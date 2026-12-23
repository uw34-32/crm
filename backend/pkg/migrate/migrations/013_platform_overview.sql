-- The platform admin's view across every workspace. Row-Level Security binds crm_app to one
-- workspace at a time, so this one function reads across them as its owner, which is a
-- superuser or has BYPASSRLS (the same requirement as 009_pipelines.sql). crm_app gets
-- EXECUTE and nothing else, and the function takes no workspace, so a caller cannot widen or
-- narrow what it reads. Who may call it is the server's decision (PLATFORM_ADMINS).
--
-- One row per live workspace and currency of won deals; a workspace with no sales has one
-- row with a NULL currency. today_start is where "today" begins for the viewer.
CREATE FUNCTION platform_overview(today_start TIMESTAMPTZ)
RETURNS TABLE (
    workspace_id UUID,
    name         TEXT,
    created_at   TIMESTAMPTZ,
    owner_email  TEXT,
    members      BIGINT,
    contacts     BIGINT,
    companies    BIGINT,
    products     BIGINT,
    open_deals   BIGINT,
    currency     TEXT,
    won_count    BIGINT,
    won_minor    BIGINT,
    today_count  BIGINT,
    today_minor  BIGINT
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
    SELECT w.id, w.name, w.created_at,
           (SELECT u.email FROM workspace_members m JOIN users u ON u.id = m.user_id
             WHERE m.workspace_id = w.id AND m.role = 'owner' ORDER BY m.created_at, u.email LIMIT 1),
           (SELECT count(*) FROM workspace_members m WHERE m.workspace_id = w.id),
           (SELECT count(*) FROM contacts c WHERE c.workspace_id = w.id AND c.deleted_at IS NULL),
           (SELECT count(*) FROM companies c WHERE c.workspace_id = w.id AND c.deleted_at IS NULL),
           (SELECT count(*) FROM products p WHERE p.workspace_id = w.id AND p.deleted_at IS NULL),
           (SELECT count(*) FROM deals d JOIN pipeline_stages st ON st.workspace_id = d.workspace_id AND st.id = d.stage_id
             WHERE d.workspace_id = w.id AND d.deleted_at IS NULL AND st.kind = 'open'),
           s.currency,
           COALESCE(s.won_count, 0), COALESCE(s.won_minor, 0),
           COALESCE(s.today_count, 0), COALESCE(s.today_minor, 0)
      FROM workspaces w
      LEFT JOIN (
          SELECT d.workspace_id, d.currency,
                 count(*) AS won_count, sum(d.value_minor)::bigint AS won_minor,
                 count(*) FILTER (WHERE d.closed_at >= today_start) AS today_count,
                 COALESCE(sum(d.value_minor) FILTER (WHERE d.closed_at >= today_start), 0)::bigint AS today_minor
            FROM deals d JOIN pipeline_stages st ON st.workspace_id = d.workspace_id AND st.id = d.stage_id
           WHERE d.deleted_at IS NULL AND st.kind = 'won'
           GROUP BY d.workspace_id, d.currency
      ) s ON s.workspace_id = w.id
     WHERE w.deleted_at IS NULL
     ORDER BY w.created_at, w.id, s.currency
$$;

REVOKE ALL ON FUNCTION platform_overview(TIMESTAMPTZ) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform_overview(TIMESTAMPTZ) TO crm_app;
