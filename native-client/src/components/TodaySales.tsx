// The sales won today: how many, how much per currency, and each one, with a way to record
// another. It loads again when its screen comes back into view, which also covers a new day.

import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { dealsApi } from '../api/crm';
import { Button } from './Button';
import { ErrorNotice } from './ErrorNotice';
import { dayKey } from '../lib/activities/timeline';
import { stageTotals, type Deal } from '../lib/deals/board';
import { formatMoney } from '../lib/deals/money';
import { toSentence } from '../lib/forms';
import { changes } from '../lib/records/changes';
import { useStore } from '../lib/store';
import { session } from '../services';
import { radius, useTheme } from '../theme';
import { dateLocale, t } from '../i18n';

const deals = dealsApi(session.api);
const LIMIT = 200;

export function TodaySales({ workspaceId }: { workspaceId: string }) {
  const theme = useTheme();
  const { version } = useStore(changes);
  const [loaded, setLoaded] = useState<{ sales: Deal[]; more: boolean } | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      deals
        .list(workspaceId, { status: 'won', close_date: dayKey(new Date()), limit: LIMIT, offset: 0 })
        .then((page) => {
          if (!live) return;
          setLoaded({ sales: [...page.items].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))), more: page.has_more });
          setError('');
        })
        .catch((err: unknown) => live && setError(toSentence(err instanceof Error ? err.message : String(err))));
      return () => {
        live = false;
      };
      // `version` and `attempt` are not read, but a change to either has to load again.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [workspaceId, version, attempt])
  );

  const totals = loaded ? stageTotals(loaded.sales) : [];
  const amounts = totals.length > 0 ? totals : [{ currency: 'USD', minor: 0 }];

  return (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={[styles.heading, { color: theme.text }]}>
        {t("Today's sales")}
      </Text>
      <Text style={{ color: theme.text2 }}>{new Intl.DateTimeFormat(dateLocale(), { dateStyle: 'full' }).format(new Date())}</Text>
      {error ? (
        <ErrorNotice message={error} onRetry={() => setAttempt((n) => n + 1)} />
      ) : !loaded ? (
        <ActivityIndicator accessibilityLabel={t("Loading today's sales")} />
      ) : (
        <>
          <View style={[styles.card, styles.summary, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <View style={styles.stat}>
              <Text style={[styles.figure, { color: theme.text }]}>{loaded.more ? `${loaded.sales.length}+` : loaded.sales.length}</Text>
              <Text style={{ color: theme.text2 }}>{t('Sales')}</Text>
            </View>
            <View style={styles.stat}>
              {amounts.map((total) => (
                <Text key={total.currency} style={[styles.figure, { color: theme.text }]}>
                  {formatMoney(total.minor, total.currency)}
                </Text>
              ))}
              <Text style={{ color: theme.text2 }}>{t('Total sold')}</Text>
            </View>
          </View>
          {loaded.sales.length === 0 ? <Text style={{ color: theme.text2 }}>{t('No sales recorded today yet.')}</Text> : null}
          {loaded.sales.map((sale) => (
            <Pressable
              key={sale.id}
              accessibilityRole="link"
              accessibilityLabel={sale.title}
              onPress={() => router.push(`/deals/${sale.id}`)}
              style={[styles.card, styles.row, { backgroundColor: theme.surface, borderColor: theme.border }]}
            >
              <View style={styles.what}>
                <Text style={[styles.name, { color: theme.text }]}>{sale.title}</Text>
                {sale.product_name ? <Text style={{ color: theme.text2 }}>{`${sale.product_name} × ${sale.quantity}`}</Text> : null}
              </View>
              {sale.value_minor > 0 ? <Text style={[styles.name, { color: theme.text }]}>{formatMoney(sale.value_minor, sale.currency)}</Text> : null}
            </Pressable>
          ))}
        </>
      )}
      <Button label={t('Record a sale')} onPress={() => router.push('/deals/new')} />
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 12 },
  heading: { fontSize: 18, fontWeight: '600' },
  card: { borderWidth: 1, borderRadius: radius, padding: 14 },
  summary: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  stat: { flexGrow: 1, flexBasis: 120 },
  figure: { fontSize: 26, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  what: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: '600' }
});
