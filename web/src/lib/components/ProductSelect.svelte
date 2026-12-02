<script>
  import { t } from '$lib/i18n.svelte.js';
  // Picks the product a sale is for from the workspace's registered products, or
  // registers a new one in stock on the spot. The chosen product goes up to the form,
  // which fills the title, the currency, and the value from it.
  import { untrack } from 'svelte';
  import { productsApi } from '$lib/api/crm.js';
  import Field from '$lib/components/Field.svelte';
  import { formatMoney, parseMoney } from '$lib/deals/money.js';
  import { toSentence } from '$lib/forms.js';
  import { api } from '$lib/session.svelte.js';

  /** @typedef {{ id: string, name: string, price_minor: number, currency: string, stock: number }} Product */
  /** @type {{ id: string, workspaceId: string, currency: string, value: Product | null, onpick: (product: Product | null) => void }} */
  let { id, workspaceId, currency, value = $bindable(null), onpick } = $props();

  const products = untrack(() => productsApi(api));
  /** @type {Product[]} */
  let list = $state([]);
  let status = $state(/** @type {'loading' | 'ready' | 'error'} */ ('loading'));
  let adding = $state(false);
  let busy = $state(false);
  let error = $state('');
  let draft = $state({ name: '', price: '', stock: '' });
  /** @type {Record<string, string>} */
  let errors = $state({});

  async function load() {
    status = 'loading';
    try {
      const page = await products.list(workspaceId, { limit: 200, offset: 0 });
      list = /** @type {Product[]} */ (page.items);
      status = 'ready';
    } catch {
      status = 'error';
    }
  }
  untrack(load);

  /** @param {Event & { currentTarget: HTMLSelectElement }} event */
  function choose(event) {
    const product = list.find((item) => item.id === event.currentTarget.value) ?? null;
    value = product;
    onpick(product);
  }

  async function register() {
    errors = {};
    const code = (currency || 'USD').toUpperCase();
    const price = parseMoney(draft.price, code);
    if (!draft.name.trim()) errors.name = t('Enter a name.');
    if (price.error) errors.price = price.error;
    if (!/^\d{1,9}$/.test(draft.stock.trim() || '0')) errors.stock = t('Enter a whole number of units.');
    if (Object.keys(errors).length > 0) return;
    busy = true;
    error = '';
    try {
      const created = /** @type {Product} */ (
        await products.create(workspaceId, { name: draft.name.trim(), price_minor: price.minor ?? 0, currency: code, stock: Number(draft.stock.trim() || '0') })
      );
      list = [...list, created].sort((a, b) => a.name.localeCompare(b.name));
      value = created;
      onpick(created);
      adding = false;
      draft = { name: '', price: '', stock: '' };
    } catch (err) {
      error = toSentence(err instanceof Error ? err.message : String(err));
    } finally {
      busy = false;
    }
  }
</script>

<div class="form-group">
  <label class="form-label" for={id}>{t('Product')}</label>
  <select {id} class="select" value={value?.id ?? ''} onchange={choose} disabled={status === 'loading'}>
    <option value="">{t('No product')}</option>
    {#each list as product (product.id)}
      <option value={product.id} disabled={product.stock < 1}>
        {product.name} · {formatMoney(product.price_minor, product.currency)} · {t('{n} in stock', { n: product.stock })}
      </option>
    {/each}
  </select>
  {#if status === 'error'}
    <p class="form-error">{t('The products could not be loaded.')} <button type="button" class="btn-link" onclick={load}>{t('Try again')}</button></p>
  {/if}
  {#if !adding}
    <button type="button" class="btn btn-ghost add" onclick={() => (adding = true)}>{t('Register a product in stock')}</button>
  {/if}
</div>

{#if adding}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<fieldset
  class="new-product"
  onkeydown={(event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      register();
    }
  }}
>
    <legend>{t('New product')}</legend>
    <Field id="{id}-name" label={t('Name')} required bind:value={draft.name} error={errors.name} />
    <div class="row">
      <Field id="{id}-price" label={t('Price')} bind:value={draft.price} error={errors.price} />
      <Field id="{id}-stock" label={t('Units in stock')} bind:value={draft.stock} error={errors.stock} />
    </div>
    {#if error}<p class="form-error">{error}</p>{/if}
    <div class="form-actions">
      <button type="button" class="btn btn-secondary" onclick={() => (adding = false)}>{t('Cancel')}</button>
      <button type="button" class="btn btn-primary" disabled={busy} aria-busy={busy} onclick={register}>{t('Save product')}</button>
    </div>
  </fieldset>
{/if}

<style>
  .add {
    margin-top: 4px;
  }
  .new-product {
    border: 1px solid var(--border);
    border-radius: var(--radius);
    padding: 12px;
    margin: 0 0 16px;
  }
  .new-product legend {
    padding: 0 6px;
    font-weight: 600;
  }
  .row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    column-gap: 12px;
  }
</style>
