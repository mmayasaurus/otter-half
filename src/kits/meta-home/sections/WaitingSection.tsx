import { memo } from 'react';
import { HOME } from '../config';
import { t } from '../logic';
import { useHomeModel } from '../model/useHomeModel';
import { port } from '../port';
import { Block } from './parts';

export const WaitingSection = memo(function WaitingSection() {
  const p = port();
  const model = useHomeModel();
  const { waiting } = p.useInbox();
  if (!model || waiting === 0) return null;
  const { WaitingTray } = p.ui;
  const welcome = model.welcome.active;
  return (
    <Block title={t('title.waiting')}>
      <WaitingTray max={welcome ? HOME.WAITING_MAX_WELCOME : HOME.WAITING_MAX} plainOverflow={welcome} />
    </Block>
  );
});
