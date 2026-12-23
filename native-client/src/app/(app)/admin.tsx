// The platform admin's overview: every business, its owner, and what it sold, with the
// totals of all of them. Money stays per currency, never converted.

import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { adminApi, type Overview, type Sales } from '../../api/admin';
import { DetailCard, DetailRow } from '../../components/DetailCard';
import { ErrorNotice } from '../../components/ErrorNotice';
import { NotFound } from '../../components/NotFound';
import { ScreenFrame } from '../../components/ScreenFrame';
import { formatMoney } from '../../lib/deals/money';
import { toSentence } from '../../lib/forms';
import { session } from '../../services';
import { useTheme } from '../../theme';
import { dateLocale, t, useLocale } from '../../i18n';

const api = adminApi(session.api);

const startOfToday = () => new Date(new Date().setHours(0, 0, 0, 0));

/** "3 sales · $1,500.00", one line per currency; a dash when there are none. */
export function salesLines(sales: Sales[]): string[] {
  return sales.length === 0 ? ['—'] : sales.map((s) => `${t('{n} sales', { n: s.count })} · ${formatMoney(s.minor, s.currency, dateLocale())}`);
}

export default function Admin() {
  useLocale();
  const theme = useTheme();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState('');
  const [missing, setMissing] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      api
        .overview(startOfToday())
        .then((data) => {
          if (!live) return;
          setOverview(data);
          setError('');
        })
        .catch((err: unknown) => {
          if (!live) return;
          // The server hides this route from everyone else behind a 404.
          if ((err as { status?: number }).status === 404) setMissing(true);
          else setError(toSentence(err instanceof Error ? err.message : String(err)));
        });
      return () => {
        live = false;
      };
      // `attempt` is not read, but a retry has to load again.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [attempt])
  );

  if (missing) return <NotFound title={t('Not found')} backHref="/" backLabel={t('Home')} />;
  return (
    <ScreenFrame backLabel={t('Home')} backHref="/">
      <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
        {t('All businesses')}
      </Text>
      {error ? <ErrorNotice message={error} onRetry={() => setAttempt((n) => n + 1)} /> : null}
      {!overview && !error ? <ActivityIndicator accessibilityLabel={t('Loading all businesses')} /> : null}
      {overview ? (
        <>
          <DetailCard title={t('All together')}>
            <DetailRow label={t('Businesses')} value={String(overview.businesses.length)} />
            <Lines label={t("Today's sales")} sales={overview.today} />
            <Lines label={t('Total sold')} sales={overview.won} />
          </DetailCard>
          {overview.businesses.map((b) => (
            <DetailCard key={b.id} title={b.name}>
              <DetailRow label={t('Owner')} value={b.owner_email || '—'} />
              <Lines label={t("Today's sales")} sales={b.today} />
              <Lines label={t('Total sold')} sales={b.won} />
              <DetailRow label={t('Open deals')} value={String(b.open_deals)} />
              <DetailRow label={t('Members')} value={String(b.members)} />
              <DetailRow label={t('Contacts')} value={String(b.contacts)} />
              <DetailRow label={t('Companies')} value={String(b.companies)} />
              <DetailRow label={t('Products')} value={String(b.products)} />
            </DetailCard>
          ))}
          {overview.businesses.length === 0 ? <View><Text style={{ color: theme.text2 }}>{t('There are no businesses yet.')}</Text></View> : null}
        </>
      ) : null}
    </ScreenFrame>
  );
}

function Lines({ label, sales }: { label: string; sales: Sales[] }) {
  return <DetailRow label={label} value={salesLines(sales).join('\n')} />;
}

const styles = StyleSheet.create({ title: { fontSize: 28, fontWeight: '700' } });
