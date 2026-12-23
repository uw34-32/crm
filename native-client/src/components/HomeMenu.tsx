// The home screen's heading with its menu button. The menu holds what is set once and
// rarely touched: the open workspace, the language, and who is signed in.

import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AdminLink } from './AdminLink';
import { Button } from './Button';
import { LanguageSwitcher } from './LanguageSwitcher';
import { WorkspaceSwitcher } from './WorkspaceSwitcher';
import { useStore } from '../lib/store';
import { session } from '../services';
import { radius, useTheme } from '../theme';
import { t } from '../i18n';

export function HomeMenu({ title }: { title: string }) {
  const theme = useTheme();
  const { user } = useStore(session.state);
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.group}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
          {title}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Menu')}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((is) => !is)}
          style={[styles.toggle, { backgroundColor: theme.surface, borderColor: theme.border }]}
        >
          <Text style={[styles.icon, { color: theme.text }]}>{open ? '✕' : '☰'}</Text>
        </Pressable>
      </View>
      {open ? (
        <View style={[styles.panel, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <Text accessibilityRole="header" style={[styles.heading, { color: theme.text }]}>
            {t('Workspaces')}
          </Text>
          <WorkspaceSwitcher />
          <LanguageSwitcher />
          <AdminLink />
          <View>
            <Text style={[styles.heading, { color: theme.text }]}>{user?.name}</Text>
            <Text style={{ color: theme.text2 }}>{user?.email}</Text>
          </View>
          <Button label={t('Sign out')} variant="secondary" onPress={() => void session.signOut()} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1, fontSize: 28, fontWeight: '700' },
  toggle: { width: 44, height: 44, borderWidth: 1, borderRadius: radius, alignItems: 'center', justifyContent: 'center' },
  icon: { fontSize: 22 },
  panel: { borderWidth: 1, borderRadius: radius, padding: 14, gap: 14 },
  heading: { fontSize: 16, fontWeight: '600' }
});
