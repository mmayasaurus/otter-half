// The Locker's way back to things from the first week.
import '../live/install';
import type { ReactElement } from 'react';
import { LinkRow, SettingsGroup } from '@/core/consent';
import { useCrew } from '../hooks';
import { useEnv } from '../ports';
import { t } from '../strings';

export default function SettingsBlock(): ReactElement | null {
  const env = useEnv();
  const crew = useCrew();
  if (!crew) return null;
  return (
    <SettingsGroup title={t('settings.title')}>
      {!crew.partner && <LinkRow label={t('settings.invite')} link="/welcome/invite" />}
      {crew.partner && <LinkRow label={t('settings.crates')} link="/welcome/crates" />}
      {!env.device.standalone() && <LinkRow label={t('settings.install')} link="/install" />}
    </SettingsGroup>
  );
}
