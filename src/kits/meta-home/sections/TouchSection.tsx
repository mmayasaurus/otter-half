import { memo } from 'react';
import { Button, Currency } from '@/core/ui';
import { t } from '../logic';
import { port } from '../port';
import { useHomeModel } from '../model/useHomeModel';
import { stage } from '../touch/stage';
import { TouchRow } from '../touch/TouchRow';
import { useTouchCaption } from '../touch/useCaption';
import { getWiring, homeLinks } from '../wiring';
import { Coach } from './Coach';
import { Block } from './parts';

/** Solo floating: onboarding's invite, or a plain button while no kit brings one. */
function Invite() {
  const p = port();
  const { Blocks, useBlockKits } = p.ui;
  const guests = useBlockKits('meta-home.invite');
  const { InviteSlot } = getWiring();
  if (InviteSlot) return <InviteSlot />;
  if (guests.length > 0) return <div className="flex flex-col gap-3 empty:hidden"><Blocks slot="meta-home.invite" /></div>;
  return <Button variant="secondary" block onClick={() => p.go(homeLinks().invite)}>{t('invite.button')}</Button>;
}

export const TouchSection = memo(function TouchSection() {
  const model = useHomeModel();
  const caption = useTouchCaption();
  const earned = stage.usePart((s) => s.earned);
  if (!model) return null;
  const solo = model.partner === null;
  return (
    <>
      {solo && <Invite />}
      <Coach id="touch" />
      <Block title={t(solo ? 'title.touchesSolo' : 'title.touches')} hidden={!solo}>
        <TouchRow onSent={() => model.clearCoach('touch')} />
        <p data-testid="touch-caption" className="flex min-h-7 items-center justify-center gap-2 pt-1 text-center text-[0.95rem] font-bold text-ink-2">
          {caption ?? (solo ? t('sent.practice.1') : null)}
          {earned && <Currency kind="shells" amount={earned.shells} size="sm" pill signed />}
        </p>
      </Block>
    </>
  );
});
