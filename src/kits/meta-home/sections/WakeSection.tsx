import { memo } from 'react';
import { HOME } from '../config';
import { t } from '../logic';
import { useHomeModel } from '../model/useHomeModel';
import { port } from '../port';
import { homeLinks } from '../wiring';
import { Block, TextButton } from './parts';

export const WakeSection = memo(function WakeSection() {
  const p = port();
  const model = useHomeModel();
  const days = model?.welcome.active ? 1 : HOME.WAKE_DAYS;
  const any = p.useHasFeed(days);
  if (!model || !any) return null;
  const { WakeFeed } = p.ui;
  return (
    <Block title={t(days === 1 ? 'title.wakeToday' : 'title.wake')}>
      <WakeFeed days={days} limit={HOME.WAKE_LIMIT} />
      <TextButton onClick={() => p.go(homeLinks().wake)}>{t('wake.all')}</TextButton>
    </Block>
  );
});
