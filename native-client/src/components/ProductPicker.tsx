// Picks the registered product a sale is for, or registers a new one in stock on the
// spot. The chosen product goes up to the form, which fills the title and value from it.

import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { productsApi, type Product } from '../api/crm';
import { formatMoney } from '../lib/deals/money';
import type { ProductBody } from '../lib/products';
import { recordsChanged } from '../lib/records/changes';
import { session } from '../services';
import { radius, useTheme } from '../theme';
import { t } from '../i18n';
import { ErrorNotice } from './ErrorNotice';
import { ProductForm } from './ProductForm';

const products = productsApi(session.api);

type Props = { workspaceId: string; currency: string; value: Product | null; onPick: (product: Product | null) => void };

export function ProductPicker({ workspaceId, currency, value, onPick }: Props) {
  const theme = useTheme();
  const [list, setList] = useState<Product[]>([]);
  const [loadError, setLoadError] = useState('');
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    products
      .list(workspaceId)
      .then((page) => {
        if (!live) return;
        setList(page.items);
        setLoadError('');
      })
      .catch((err: unknown) => live && setLoadError(err instanceof Error ? err.message : String(err)));
    return () => {
      live = false;
    };
  }, [workspaceId, attempt]);

  function choose(product: Product | null) {
    onPick(product);
    setOpen(false);
  }

  async function register(body: ProductBody) {
    const created = await products.create(workspaceId, body);
    recordsChanged();
    setList((all) => [...all, created].sort((a, b) => a.name.localeCompare(b.name)));
    setAdding(false);
    choose(created);
  }

  const row = (key: string, label: string, selected: boolean, disabled: boolean, onPress: () => void) => (
    <Pressable
      key={key}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.row, { backgroundColor: theme.surface2, borderColor: selected ? theme.accentStrong : theme.border, opacity: disabled ? 0.5 : 1 }]}
    >
      <Text style={{ color: theme.text, fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
  const describe = (p: Product) => `${p.name} · ${formatMoney(p.price_minor, p.currency)} · ${t('{n} in stock', { n: p.stock })}`;

  return (
    <View style={styles.group}>
      <Text style={[styles.label, { color: theme.text }]}>{t('Product')}</Text>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((is) => !is)} style={[styles.row, { backgroundColor: theme.surface2, borderColor: theme.border }]}>
        <Text style={{ color: theme.text, fontSize: 16 }}>{value ? describe(value) : t('No product')}</Text>
      </Pressable>
      {open ? (
        <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel={t('Product')}>
          {row('none', t('No product'), !value, false, () => choose(null))}
          {list.map((p) => row(p.id, describe(p), value?.id === p.id, p.stock < 1, () => choose(p)))}
        </View>
      ) : null}
      {loadError ? <ErrorNotice message={loadError} onRetry={() => setAttempt((n) => n + 1)} /> : null}
      {adding ? (
        <ProductForm currency={currency} onSave={register} onCancel={() => setAdding(false)} />
      ) : (
        <Pressable accessibilityRole="button" onPress={() => setAdding(true)} hitSlop={8}>
          <Text style={{ color: theme.accentText, fontSize: 16 }}>{t('Register a product in stock')}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  label: { fontSize: 14, fontWeight: '600' },
  row: { minHeight: 48, borderWidth: 1, borderRadius: radius, paddingHorizontal: 14, paddingVertical: 10, justifyContent: 'center' }
});
