<script>
  import { t } from '$lib/i18n.svelte.js';
  import { untrack } from 'svelte';
  import { productsApi } from '$lib/api/crm.js';
  import ErrorNotice from '$lib/components/ErrorNotice.svelte';
  import Field from '$lib/components/Field.svelte';
  import { formatMoney, majorText, parseMoney } from '$lib/deals/money.js';
  import { toSentence } from '$lib/forms.js';
  import { api } from '$lib/session.svelte.js';
  import { showToast } from '$lib/toast.svelte.js';
  import { workspaces } from '$lib/workspaces.svelte.js';

  /** @typedef {{ id: string, name: string, price_minor: number, currency: string, stock: number }} Product */
  const products = productsApi(api);
  const workspaceId = $derived(workspaces.current?.id ?? '');

  /** @type {Product[]} */
  let list = $state([]);
  let status = $state(/** @type {'loading' | 'ready' | 'error'} */ ('loading'));
  let error = $state('');
  let draft = $state({ name: '', price: '', stock: '', currency: 'USD' });
  /** @type {Record<string, string>} */
  let errors = $state({});
  let busy = $state(false);
  /** @type {string | null} */
  let editing = $state(null);
  let edit = $state({ name: '', price: '', stock: '' });
  let editError = $state('');

  async function load() {
    status = 'loading';
    try {
      const page = await products.list(workspaceId, { limit: 200, offset: 0 });
      list = /** @type {Product[]} */ (page.items);
      status = 'ready';
    } catch (err) {
      error = toSentence(err instanceof Error ? err.message : String(err));
      status = 'error';
    }
  }
  $effect(() => {
    if (workspaceId) untrack(load);
  });

  /** @param {SubmitEvent} event */
  async function add(event) {
    event.preventDefault();
    errors = {};
    const code = draft.currency.trim().toUpperCase();
    const price = /^[A-Z]{3}$/.test(code) ? parseMoney(draft.price, code) : { error: t('Enter a three-letter currency code such as USD.') };
    if (!draft.name.trim()) errors.name = t('Enter a name.');
    if (price.error) errors.price = price.error;
    if (!/^\d{1,9}$/.test(draft.stock.trim() || '0')) errors.stock = t('Enter a whole number of units.');
    if (Object.keys(errors).length > 0) return;
    busy = true;
    try {
      await products.create(workspaceId, { name: draft.name.trim(), price_minor: price.minor ?? 0, currency: code, stock: Number(draft.stock.trim() || '0') });
      draft = { name: '', price: '', stock: '', currency: code };
      showToast(t('Product saved'));
      await load();
    } catch (err) {
      errors.name = toSentence(err instanceof Error ? err.message : String(err));
    } finally {
      busy = false;
    }
  }

  /** @param {Product} product */
  function startEdit(product) {
    editing = product.id;
    editError = '';
    edit = { name: product.name, price: majorText(product.price_minor, product.currency), stock: String(product.stock) };
  }

  /** @param {Product} product */
  async function saveEdit(product) {
    const price = parseMoney(edit.price, product.currency);
    if (!edit.name.trim()) return (editError = t('Enter a name.'));
    if (price.error) return (editError = price.error);
    if (!/^\d{1,9}$/.test(edit.stock.trim())) return (editError = t('Enter a whole number of units.'));
    try {
      await products.update(workspaceId, product.id, { name: edit.name.trim(), price_minor: price.minor ?? 0, stock: Number(edit.stock.trim()) });
      editing = null;
      showToast(t('Product saved'));
      await load();
    } catch (err) {
      editError = toSentence(err instanceof Error ? err.message : String(err));
    }
  }

  /** @param {Product} product */
  async function remove(product) {
    if (!confirm(t('Delete {name}? Past sales keep their record.', { name: product.name }))) return;
    try {
      await products.remove(workspaceId, product.id);
      await load();
    } catch (err) {
      showToast(toSentence(err instanceof Error ? err.message : String(err)));
    }
  }
</script>

<svelte:head>
  <title>{t('Products · CRM')}</title>
</svelte:head>

<div class="animate-in">
  <h1 class="page-title">{t('Products')}</h1>
  <p class="page-lede">{t('What you sell and how many units you have. Selling a product takes units out of stock; deleting that sale puts them back.')}</p>

  <form class="section-card section-card-body" novalidate onsubmit={add}>
    <Field id="product-name" label={t('Name')} required bind:value={draft.name} error={errors.name} />
    <div class="row">
      <Field id="product-price" label={t('Price')} bind:value={draft.price} error={errors.price} />
      <Field id="product-currency" label={t('Currency')} autocomplete="off" bind:value={draft.currency} />
      <Field id="product-stock" label={t('Units in stock')} bind:value={draft.stock} error={errors.stock} />
    </div>
    <div class="form-actions">
      <button class="btn btn-primary" type="submit" disabled={busy} aria-busy={busy}>{t('Save product')}</button>
    </div>
  </form>

  {#if status === 'error'}
    <ErrorNotice message={error} onretry={load} />
  {:else if status === 'ready' && list.length === 0}
    <p class="empty">{t('No products yet')}</p>
  {:else}
    <ul class="products">
      {#each list as product (product.id)}
        <li class="product section-card section-card-body">
          {#if editing === product.id}
            <Field id="edit-name" label={t('Name')} bind:value={edit.name} />
            <div class="row two">
              <Field id="edit-price" label={t('Price')} bind:value={edit.price} />
              <Field id="edit-stock" label={t('Units in stock')} bind:value={edit.stock} />
            </div>
            {#if editError}<p class="form-error">{editError}</p>{/if}
            <div class="form-actions">
              <button type="button" class="btn btn-secondary" onclick={() => (editing = null)}>{t('Cancel')}</button>
              <button type="button" class="btn btn-primary" onclick={() => saveEdit(product)}>{t('Save product')}</button>
            </div>
          {:else}
            <div class="line">
              <div>
                <strong>{product.name}</strong>
                <div class="meta">{formatMoney(product.price_minor, product.currency)}</div>
              </div>
              <div class="stock" class:out={product.stock < 1}>{t('{n} in stock', { n: product.stock })}</div>
            </div>
            <div class="form-actions">
              <button type="button" class="btn btn-ghost" onclick={() => remove(product)}>{t('Delete')}</button>
              <button type="button" class="btn btn-secondary" onclick={() => startEdit(product)}>{t('Edit')}</button>
            </div>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  .row {
    display: grid;
    grid-template-columns: 2fr 1fr 1fr;
    column-gap: 12px;
  }
  .row.two {
    grid-template-columns: 1fr 1fr;
  }
  .products {
    list-style: none;
    padding: 0;
    margin: 16px 0 0;
    display: grid;
    gap: 12px;
  }
  .line {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
  }
  .meta {
    color: var(--text2);
    font-size: 0.875rem;
  }
  .stock {
    font-weight: 600;
  }
  .stock.out {
    color: var(--danger, #c0392b);
  }
  .empty {
    margin-top: 16px;
    color: var(--text2);
  }
</style>
