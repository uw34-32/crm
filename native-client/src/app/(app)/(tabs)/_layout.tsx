import { Tabs } from 'expo-router';
import { useTheme } from '../../../theme';
import { t, useLocale } from '../../../i18n';

export default function TabsLayout() {
  useLocale();
  const theme = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.accentText,
        tabBarInactiveTintColor: theme.text2,
        tabBarStyle: { backgroundColor: theme.surface, borderTopColor: theme.border },
        // No icons yet: the labels carry the navigation.
        tabBarIconStyle: { display: 'none' },
        tabBarLabelStyle: { fontSize: 14, fontWeight: '600', paddingVertical: 10 }
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('Home') }} />
      <Tabs.Screen name="contacts" options={{ title: t('Contacts') }} />
      {/* One company is expected, so companies have no tab; their screens stay reachable from a contact. */}
      <Tabs.Screen name="companies" options={{ href: null }} />
      <Tabs.Screen name="products" options={{ title: t('Products') }} />
      <Tabs.Screen name="pipeline" options={{ title: t('Sales') }} />
    </Tabs>
  );
}
