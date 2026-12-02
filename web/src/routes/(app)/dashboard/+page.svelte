<script>
  import { dateLocale, t } from '$lib/i18n.svelte.js';
  import { untrack } from 'svelte';
  import { dealsApi } from '$lib/api/crm.js';
  import ErrorNotice from '$lib/components/ErrorNotice.svelte';
  import { dayKey } from '$lib/activities/timeline.js';
  import { stageTotals } from '$lib/deals/board.js';
  import { formatMoney } from '$lib/deals/money.js';
  import { toSentence } from '$lib/forms.js';
  import { api, session } from '$lib/session.svelte.js';
  import { workspaces } from '$lib/workspaces.svelte.js';

  const deals = dealsApi(api);
  const LIMIT = 200;

  let workspace = $derived(workspaces.current);
  /** @type {any[]} */
  let sales = $state([]);
  let more = $state(false);
  let status = $state(/** @type {'loading' | 'ready' | 'error'} */ ('loading'));
  let error = $state('');

  const today = new Intl.DateTimeFormat(dateLocale(), { dateStyle: 'full' }).format(new Date());
  const totals = $derived(stageTotals(sales));

  async function load() {
    if (!workspace) return;
    status = 'loading';
    try {
      const page = await deals.list(workspace.id, { status: 'won', close_date: dayKey(new Date()), limit: LIMIT, offset: 0 });
      sales = [...page.items].sort((a, b) => b.created_at.localeCompare(a.created_at));
      more = page.has_more;
      status = 'ready';
    } catch (err) {
      error = toSentence(err instanceof Error ? err.message : String(err));
      status = 'error';
    }
  }

  $effect(() => {
    if (workspace) untrack(load);
  });

  /** @param {any} sale */
  const detail = (sale) => (sale.product_name ? `${sale.product_name} × ${sale.quantity}` : '');
</script>

<svelte:head>
  <title>{workspace ? `${workspace.name} · ` : ''}CRM</title>
</svelte:head>

{#if workspace}
  <div class="animate-in">
    <h1 class="page-title">{workspace.name}</h1>
    <p class="page-lede">{t('Welcome, {name}.', { name: session.user?.name ?? '' })}</p>

    <section class="section-card" aria-labelledby="today-heading">
      <div class="section-card-header">
        <h2 id="today-heading" class="section-card-title">{t("Today's sales")}</h2>
        <span class="day">{today}</span>
      </div>
      <div class="section-card-body">
        {#if status === 'error'}
          <ErrorNotice message={error} onretry={load} />
        {:else if status === 'loading'}
          <span class="skeleton" style="display:block;height:96px;border-radius:var(--radius)" aria-busy="true"></span>
        {:else}
          <div class="summary">
            <div class="stat">
              <div class="stat-value">{more ? `${sales.length}+` : sales.length}</div>
              <div class="stat-label">{t('Sales')}</div>
            </div>
            <div class="stat">
              {#each totals as total (total.currency)}
                <div class="stat-value">{formatMoney(total.minor, total.currency)}</div>
              {:else}
                <div class="stat-value">{formatMoney(0, 'USD')}</div>
              {/each}
              <div class="stat-label">{t('Total sold')}</div>
            </div>
          </div>
          {#if sales.length === 0}
            <p class="empty">{t('No sales recorded today yet.')}</p>
          {:else}
            <ul class="sales">
              {#each sales as sale (sale.id)}
                <li>
                  <a href="/deals/{sale.id}">
                    <span class="sale-title">{sale.title}</span>
                    {#if detail(sale)}<span class="sale-detail">{detail(sale)}</span>{/if}
                    <span class="sale-value">{sale.value_minor > 0 ? formatMoney(sale.value_minor, sale.currency) : ''}</span>
                  </a>
                </li>
              {/each}
            </ul>
          {/if}
          <a class="btn btn-primary record" href="/deals/new">{t('Record a sale')}</a>
        {/if}
      </div>
    </section>
  </div>
{/if}

<style>
  .day {
    color: var(--text2);
    font-size: 0.875rem;
  }
  .summary {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    gap: 16px;
    margin-bottom: 16px;
  }
  .stat-value {
    font-size: 1.75rem;
    font-weight: 700;
    letter-spacing: -0.5px;
  }
  .stat-label {
    color: var(--text2);
    font-size: 0.875rem;
  }
  .empty {
    color: var(--text2);
  }
  .sales {
    list-style: none;
    padding: 0;
    margin: 0 0 16px;
    border-top: 1px solid var(--border);
  }
  .sales a {
    display: flex;
    align-items: baseline;
    gap: 12px;
    min-height: 44px;
    padding: 10px 0;
    border-bottom: 1px solid var(--border);
    color: var(--text);
  }
  .sales a:hover {
    text-decoration: none;
    background: var(--surface2);
  }
  .sale-title {
    font-weight: 500;
  }
  .sale-detail {
    color: var(--text2);
    font-size: 0.875rem;
  }
  .sale-value {
    margin-left: auto;
    font-weight: 600;
  }
  .record {
    display: inline-flex;
  }
</style>
