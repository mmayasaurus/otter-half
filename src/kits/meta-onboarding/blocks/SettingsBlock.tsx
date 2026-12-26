// The Locker's way back to things from the first week.
import '../live/install';
import type { ReactElement } from 'react';
import { LinkRow, SettingsGroup } from '@/core/consent';
import { useBasket } from '../basket';
import { useCrew } from '../hooks';
import { pairStateOf } from '../logic/pairing';
import { useEnv } from '../ports';
import { t } from '../strings';

export default function SettingsBlock(): ReactElement | null {
  const env = useEnv();
  const crew = useCrew();
  const { basket } = useBasket();
  if (!crew) return null;
  const kept = pairStateOf(crew.raft) === 'paired' && [basket.note, basket.gift, basket.answer].some((item) => item?.state === 'draft');
  return (
    <SettingsGroup title={t('settings.title')}>
      {!crew.partner && <LinkRow label={t('settings.invite')} link="/welcome/invite" />}
      {kept && <LinkRow label={t('settings.basket')} link="/welcome/basket" />}
      {crew.partner && <LinkRow label={t('settings.crates')} link="/welcome/crates" />}
      {!env.device.standalone() && <LinkRow label={t('settings.install')} link="/install" />}
    </SettingsGroup>
  );
}
