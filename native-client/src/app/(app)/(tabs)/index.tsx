import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { HomeMenu } from '../../../components/HomeMenu';
import { TodaySales } from '../../../components/TodaySales';
import { useStore } from '../../../lib/store';
import { workspaces } from '../../../services';
import { useTheme } from '../../../theme';
import { t, useLocale } from '../../../i18n';

export default function Home() {
  useLocale();
  const theme = useTheme();
  const { current } = useStore(workspaces.state);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Keyed by workspace, so choosing another one closes the menu. */}
        <HomeMenu key={`menu-${current?.id}`} title={current?.name ?? t('Workspace')} />
        {current ? <TodaySales key={`sales-${current.id}`} workspaceId={current.id} /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, gap: 16, maxWidth: 640, width: '100%', alignSelf: 'center' }
});
