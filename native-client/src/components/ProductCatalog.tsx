// What the workspace sells: each product's price and units in stock, with registering,
// editing, and deleting. Selling and restocking elsewhere reloads the list.

import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { productsApi, type Product } from '../api/crm';
import { Button } from './Button';
import { ConfirmDialog } from './ConfirmDialog';
import { ErrorNotice } from './ErrorNotice';
import { ProductForm } from './ProductForm';
import { TextAction } from './TextAction';
import { formatMoney } from '../lib/deals/money';
import type { ProductBody } from '../lib/products';
import { changes, recordsChanged } from '../lib/records/changes';
import { useStore } from '../lib/store';
import { toSentence } from '../lib/forms';
import { session } from '../services';
import { radius, useTheme } from '../theme';
import { t } from '../i18n';

const products = productsApi(session.api);

export function ProductCatalog({ workspaceId }: { workspaceId: string }) {
  const theme = useTheme();
  const { version } = useStore(changes);
  const [list, setList] = useState<Product[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState('');
  const [removing, setRemoving] = useState<Product | null>(null);
  const [busy, setBusy] = useState(false);
  const [removeError, setRemoveError] = useState('');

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
  }, [workspaceId, version, attempt]);

  async function add(body: ProductBody) {
    await products.create(workspaceId, body);
    setAdding(false);
    recordsChanged();
  }

  async function save(id: string, body: ProductBody) {
    await products.update(workspaceId, id, body);
    setEditing('');
    recordsChanged();
  }

  async function remove() {
    if (!removing) return;
    setBusy(true);
    setRemoveError('');
    try {
      await products.remove(workspaceId, removing.id);
      setRemoving(null);
      recordsChanged();
    } catch (err) {
      setRemoveError(toSentence(err instanceof Error ? err.message : String(err)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
        {t('Products')}
      </Text>
      <Text style={{ color: theme.text2 }}>{t('What you sell and how many units you have. Selling a product takes units out of stock; deleting that sale puts them back.')}</Text>
      {adding ? <ProductForm onSave={add} onCancel={() => setAdding(false)} /> : <Button label={t('Add a product')} onPress={() => setAdding(true)} />}
      {loadError ? <ErrorNotice message={loadError} onRetry={() => setAttempt((n) => n + 1)} /> : null}
      {!list ? (
        loadError ? null : <ActivityIndicator accessibilityLabel={t('Loading the products')} />
      ) : list.length === 0 ? (
        <Text style={{ color: theme.text2 }}>{t('No products yet')}</Text>
      ) : (
        list.map((product) =>
          editing === product.id ? (
            <ProductForm key={product.id} initial={product} onSave={(body) => save(product.id, body)} onCancel={() => setEditing('')} />
          ) : (
            <View key={product.id} style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <Text style={[styles.name, { color: theme.text }]}>{product.name}</Text>
              <Text style={{ color: theme.text2 }}>{formatMoney(product.price_minor, product.currency)}</Text>
              <Text style={[styles.stock, { color: product.stock < 1 ? theme.dangerText : theme.text }]}>{t('{n} in stock', { n: product.stock })}</Text>
              <View style={styles.actions}>
                <TextAction label={t('Edit')} accessibilityLabel={t('Edit {name}', { name: product.name })} onPress={() => setEditing(product.id)} />
                <TextAction
                  label={t('Delete')}
                  danger
                  accessibilityLabel={t('Delete {name}', { name: product.name })}
                  onPress={() => {
                    setRemoveError('');
                    setRemoving(product);
                  }}
                />
              </View>
            </View>
          )
        )
      )}
      <ConfirmDialog
        visible={removing !== null}
        title={t('Delete {name}', { name: removing?.name ?? '' })}
        message={t('Past sales keep their record.')}
        confirmLabel={t('Delete product')}
        busy={busy}
        error={removeError}
        onConfirm={() => void remove()}
        onCancel={() => setRemoving(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 12 },
  title: { fontSize: 28, fontWeight: '700' },
  card: { borderWidth: 1, borderRadius: radius, padding: 14, gap: 4 },
  name: { fontSize: 17, fontWeight: '600' },
  stock: { fontSize: 16, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 20, justifyContent: 'flex-end', marginTop: 4 }
});
