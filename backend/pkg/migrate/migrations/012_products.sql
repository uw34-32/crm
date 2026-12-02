-- Products are what a workspace sells, with a price and the units in stock. Deleting one
-- is a soft delete, so crm_app cannot remove rows at all.
--
-- A deal may name one product and a quantity. Recording the sale takes the quantity out
-- of stock in the same transaction, and deleting the deal puts it back. The reference
-- is composite with workspace_id for the reason given in 010_deals.sql.
CREATE TABLE products (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL REFERENCES workspaces (id),
    name         TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 200),
    price_minor  BIGINT NOT NULL DEFAULT 0 CHECK (price_minor BETWEEN 0 AND 999999999999999),
    currency     TEXT NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
    stock        INT NOT NULL DEFAULT 0 CHECK (stock BETWEEN 0 AND 1000000000),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at   TIMESTAMPTZ,
    UNIQUE (workspace_id, id)
);

REVOKE DELETE ON products FROM crm_app;

CREATE INDEX products_list_idx ON products (workspace_id, lower(name), id) WHERE deleted_at IS NULL;

ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE products FORCE ROW LEVEL SECURITY;

CREATE POLICY products_tenant ON products FOR ALL
    USING (workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid)
    WITH CHECK (workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid);

ALTER TABLE deals
    ADD COLUMN product_id UUID,
    ADD COLUMN quantity   INT NOT NULL DEFAULT 1 CHECK (quantity BETWEEN 1 AND 1000000000),
    ADD FOREIGN KEY (workspace_id, product_id) REFERENCES products (workspace_id, id);

CREATE INDEX deals_product_idx ON deals (workspace_id, product_id) WHERE product_id IS NOT NULL;
