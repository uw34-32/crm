// A menu entry for the platform admin only. It asks the server who the user is, because the
// sign-in answers do not say; anyone else sees nothing, and so does a failed lookup.

import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { adminApi } from '../api/admin';
import { Button } from './Button';
import { session } from '../services';
import { t } from '../i18n';

export function AdminLink() {
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const yes = await adminApi(session.api).isAdmin();
        if (live) setAdmin(yes);
      } catch {
        // Not shown is the safe answer.
      }
    })();
    return () => {
      live = false;
    };
  }, []);
  return admin ? <Button label={t('All businesses')} variant="secondary" onPress={() => router.push('/admin')} /> : null;
}
