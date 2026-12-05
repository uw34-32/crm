// The name, price, and units in stock of a product, for registering one or editing it.
// Checks mirror the API's limits and run on save.

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Product } from '../api/crm';
import { majorText } from '../lib/deals/money';
import { productBody, type ProductBody } from '../lib/products';
import { toSentence } from '../lib/forms';
import { radius, useTheme } from '../theme';
import { t } from '../i18n';
import { Button } from './Button';
import { ErrorNotice } from './ErrorNotice';
import { Field } from './Field';

type Props = {
  /** The product being edited; without one the form registers a new product. */
  initial?: Product;
  /** The currency of a new product; an edited one keeps its own. */
  currency?: string;
  onSave: (body: ProductBody) => Promise<void>;
  onCancel: () => void;
};

export function ProductForm({ initial, currency = 'USD', onSave, onCancel }: Props) {
  const theme = useTheme();
  const code = initial?.currency ?? (currency.trim().toUpperCase() || 'USD');
  const [name, setName] = useState(initial?.name ?? '');
  const [price, setPrice] = useState(initial ? majorText(initial.price_minor, code) : '');
  const [stock, setStock] = useState(initial ? String(initial.stock) : '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    const checked = productBody({ name, price, stock }, code);
    setErrors(checked.errors ?? {});
    setError('');
    if (!checked.body) return;
    setBusy(true);
    try {
      await onSave(checked.body);
    } catch (err) {
      setError(toSentence(err instanceof Error ? err.message : String(err)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[styles.box, { borderColor: theme.border }]}>
      <Field label={t('Name')} value={name} onChangeText={setName} error={errors.name} />
      <Field label={t('Price')} value={price} onChangeText={setPrice} error={errors.price} keyboardType="decimal-pad" />
      <Field label={t('Units in stock')} value={stock} onChangeText={setStock} error={errors.stock} keyboardType="number-pad" />
      {error ? <ErrorNotice message={error} /> : null}
      <Button label={t('Save product')} busy={busy} onPress={() => void save()} />
      <Button label={t('Discard product')} variant="secondary" disabled={busy} onPress={onCancel} />
    </View>
  );
}

const styles = StyleSheet.create({ box: { borderWidth: 1, borderRadius: radius, padding: 12, gap: 12 } });
