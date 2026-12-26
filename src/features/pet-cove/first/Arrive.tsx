// The second partner's first sight of the Cove: the scene exactly as it is right now, and a parcel by their ring.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { haptics, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, Stack, cx } from '@/core/ui';
import { DEFAULT_WRAP, ItemArt } from '@/kits/pet-goods-kit';
import { PocketSheet } from '../PocketTray';
import { Scene } from '../scene/Scene';
import { useScene } from '../scene/useScene';
import { useCove } from '../state';
import { S } from '../strings';
import { firstRoute, welcomeWaiting } from './firstRun';

export function Arrive(): ReactNode {
  const nav = useNav();
  const reduced = useReducedMotion();
  const { me, partner, partnerName, cove, firstRun, role } = useCove();
  const scene = useScene();
  const [open, setOpen] = useState(false);
  const wrapped = welcomeWaiting(cove, me.id);
  const met = firstRun.state !== 'new' && firstRun.state !== 'skipped'; // they said hello before the Cove was founded
  const next = (): void => nav.go(met ? firstRoute(firstRun, role) : '/first/meet?arrived=1');
  const untie = (): void => { haptics.tap(); setOpen(true); };
  return (
    <>
      <Scene model={scene.model} backdrop={scene.backdrop} members={{ me, partner }} sky={scene.sky} ready arriving
        parcel={wrapped ? (
          <button type="button" aria-label={S.parcelLabel(S.welcomeTitle)} onClick={untie} className="grid size-20 place-items-center rounded-full focus-visible:outline-3 focus-visible:outline-white">
            <span className={cx('inline-flex', !reduced && 'pc-parcel')}><ItemArt itemId={DEFAULT_WRAP} size={68} decorative /></span>
          </button>
        ) : undefined} />
      <Stack gap={4} className="relative z-10 -mt-5 rounded-t-[1.75rem] bg-bg px-5 pt-7 pb-10 text-center">
        <h2 className="m-0 text-2xl leading-snug">{S.arriveLine(partnerName)}</h2>
        <p role="status" className="m-0 text-ink-2">{wrapped ? S.arriveParcel : S.arriveOpened}</p>
        {wrapped && <Button block variant="secondary" icon="🎁" onClick={untie}>{S.untieHint}</Button>}
        <Button block size="lg" onClick={next}>{met ? S.tinyOn : S.meetCta}</Button>
      </Stack>
      <PocketSheet giftId={open ? 'welcome' : ''} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
