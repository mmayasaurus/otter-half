// Barnacle's welcome: three cards, skippable from every one of them (spec 3.2).
import { useEffect, useRef, useState } from 'react';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useMySetting } from '@/core/services';
import { Button, Screen, cx } from '@/core/ui';
import { HostLine } from '@/kits/party-stage-kit';
import { INTRO } from '../strings';
import { Barnacle, type BarnaclePose } from '../ui/Barnacle';
import { useMotion } from '../ui/common';
import { openDip, useQuickDips } from './Home';

export const INTRO_SEEN = 'party-sandbar.introSeen';
const POSES: readonly BarnaclePose[] = ['wave', 'deal', 'hush'];
const SWIPE_PX = 48;

export function Intro() {
  const nav = useNav();
  const motion = useMotion();
  const dips = useQuickDips();
  const [seen, setSeen] = useMySetting<boolean>(INTRO_SEEN, false);
  const [at, setAt] = useState(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const card = INTRO.cards[at]!;
  const last = at === INTRO.cards.length - 1;

  const move = (to: number) => {
    if (to < 0 || to >= INTRO.cards.length || to === at) return;
    sfx.play('pop', { volume: 0.6 });
    haptics.tap();
    setAt(to);
  };
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else heading.current?.focus({ preventScroll: true });
  }, [at]);

  const finish = (dip: boolean) => {
    if (!seen) void setSeen(true);
    nav.go('/', { replace: true }); // the Sandbar stays underneath, so "back" from the dip lands there
    if (dip && dips[0]) openDip(dips[0]);
  };

  return (
    <Screen title={INTRO.screen} back={false} actions={<Button size="sm" variant="ghost" onClick={() => finish(false)}>{INTRO.skip}</Button>}
      footer={last
        ? <div className="flex flex-col gap-2"><Button block onClick={() => finish(true)}>{INTRO.dip}</Button><Button block variant="ghost" onClick={() => finish(false)}>{INTRO.look}</Button></div>
        : <Button block onClick={() => move(at + 1)}>{INTRO.next}</Button>}>
      <div className="flex min-h-full touch-pan-y flex-col items-center justify-center gap-5 text-center" data-intro={at + 1}
        onPointerDown={(e) => { start.current = { x: e.clientX, y: e.clientY }; }}
        onPointerCancel={() => { start.current = null; }}
        onPointerUp={(e) => {
          const from = start.current;
          start.current = null;
          if (!from) return;
          const dx = e.clientX - from.x;
          if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(e.clientY - from.y) * 1.5) move(at + (dx < 0 ? 1 : -1));
        }}>
        <div className="relative w-full max-w-[20rem] overflow-hidden rounded-card border border-line bg-cove-soft pt-6">
          <div aria-hidden="true" className="absolute inset-x-[-10%] bottom-[-3.2rem] h-24 rounded-[50%] bg-shell-soft" />
          <Barnacle key={at} pose={POSES[at]!} className="relative mx-auto h-44 w-36" />
        </div>
        <div key={`text-${at}`} className={cx('flex flex-col items-center gap-3', motion('sb-rise') ?? 'sb-fade')}>
          <h2 ref={heading} tabIndex={-1} className="text-3xl outline-none">{card.title}</h2>
          <p className="max-w-[21rem] text-lg leading-relaxed text-ink-2">{card.body}</p>
          <div className="text-left"><HostLine text={card.barnacle} /></div>
        </div>
        <div className="flex items-center" role="group" aria-label={INTRO.position(at + 1, INTRO.cards.length)}>
          {INTRO.cards.map((c, i) => (
            <button key={c.title} type="button" aria-label={INTRO.position(i + 1, INTRO.cards.length)} aria-current={i === at ? 'step' : undefined} onClick={() => move(i)} className="grid size-11 place-items-center">
              <span className={cx('h-2.5 rounded-pill transition-[width]', i === at ? 'w-7 bg-tone' : 'w-2.5 bg-line-strong')} />
            </button>
          ))}
        </div>
      </div>
    </Screen>
  );
}
