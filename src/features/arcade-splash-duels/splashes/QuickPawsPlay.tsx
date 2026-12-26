// Quick Paws: a tide pool from above; the sprat leaps from its middle. The fish is shown by writing its style inside
// the animation frame, and that frame's own time stamp is what the reaction is measured from.
import { useRef } from 'react';
import { haptics, sfx } from '@/core/fx';
import { cx } from '@/core/ui';
import { particleBudget, useScorePops } from '@/kits/arcade-board-kit';
import { useShellOtter } from '@/kits/arcade-kit';
import { SLIP_LINES } from '../content/copy';
import { JUMPS, LEAF_MS, SHOWN, TAP, UP_MS } from '../logic/splashes/quickPaws';
import type { QuickPawsPrompt, QuickPawsState } from '../logic/splashes/quickPaws';
import type { SplashPlayProps } from '../logic/types';
import { Leaf, Pool, Sprat, TinyFish } from '../ui/art';
import { useSlipBubble } from '../ui/SlipBubble';
import { useChange, useFrame, useOneFinger } from '../ui/hooks';

const FREEZE_MS = 120;
/** A leaf still explains a tap this long after it has gone under. */
const LEAF_BLAME_MS = 700;
const DROPS = Array.from({ length: 9 }, (_, i) => i);

export function QuickPawsPlay({ prompt, state, clock, record, calm }: SplashPlayProps<QuickPawsPrompt, QuickPawsState>) {
  const root = useRef<HTMLDivElement>(null);
  const fish = useRef<HTMLDivElement>(null);
  const leaf = useRef<HTMLDivElement>(null);
  const spray = useRef<HTMLDivElement>(null);
  const jump = useRef<Animation | null>(null);
  const drawn = useRef(-1);
  const { pop, layer } = useScorePops(3);
  const slip = useSlipBubble(calm);
  const otter = useShellOtter();

  useFrame((stamp) => {
    const t = clock.now();
    const next = drawn.current + 1;
    if (next < JUMPS && t >= prompt.jumpAt[next]! && fish.current) {
      drawn.current = next;
      fish.current.style.opacity = '1';
      fish.current.dataset.up = String(next);
      record(SHOWN, next, undefined, stamp);
      if (!calm) {
        jump.current = fish.current.animate([
          { transform: 'translate(-50%, -34%) rotate(-24deg) scale(.86)', easing: 'cubic-bezier(.2,.9,.4,1)' },
          { transform: 'translate(-50%, -78%) rotate(-6deg) scale(1.06)', offset: 0.45, easing: 'ease-in' },
          { transform: 'translate(-46%, -36%) rotate(30deg) scale(.9)' },
        ], { duration: UP_MS, fill: 'forwards' });
        burst(spray.current, particleBudget(DROPS.length));
      }
      sfx.play('splash', { volume: 0.55 });
    }
    if (leaf.current) {
      const up = prompt.leaves.some((l) => t >= l.at && t < l.at + LEAF_MS);
      const shown = leaf.current.style.opacity === '1';
      if (up !== shown) {
        leaf.current.style.opacity = up ? '1' : '0';
        leaf.current.dataset.up = up ? 'yes' : '';
      }
    }
  });

  const hide = (after: number): void => {
    const el = fish.current;
    if (!el) return;
    delete el.dataset.up;
    jump.current?.pause();
    setTimeout(() => {
      el.style.opacity = '0';
      jump.current?.cancel();
      jump.current = null;
    }, after);
  };
  const caught = state.caught.filter((c) => c >= 0).length;
  useChange(caught, () => {
    const i = state.caught.findLastIndex((c) => c >= 0);
    hide(FREEZE_MS);
    const box = root.current?.getBoundingClientRect();
    if (box) pop(box.width / 2, box.height * 0.3, `${state.caught[i]!} ms`, state.caught[i]! < 350 ? 2 : 0);
    sfx.play('pop', { pitch: 1 + 0.08 * caught });
    haptics.medium();
    if (state.caught[i]! < 350) otter.cheer();
  });
  useChange(state.dived.filter(Boolean).length, () => hide(0));
  useChange(state.slips, (n) => {
    const t = clock.now();
    slip.say(prompt.leaves.some((l) => t >= l.at && t < l.at + LEAF_MS + LEAF_BLAME_MS) ? SLIP_LINES.leaf : SLIP_LINES.early, n);
  });

  const finger = useOneFinger((event) => record(TAP, undefined, undefined, event.timeStamp));
  return (
    <div className="flex h-full touch-none flex-col gap-3 p-3" data-testid="sd-tap" {...finger}>
      <Pool className="min-h-0 flex-1">
        <div ref={root} className="absolute inset-0">
          <svg viewBox="0 0 200 200" className="absolute left-1/2 top-1/2 w-11/12 max-w-96 -translate-x-1/2 -translate-y-1/2 text-cove" aria-hidden="true">
            <circle cx="100" cy="100" r="92" fill="currentColor" opacity=".12" />
            {[78, 56, 34].map((r, i) => (
              <circle
                key={r} cx="100" cy="100" r={r} fill="none" stroke="currentColor" strokeWidth="2.500" opacity={0.25 + i * 0.12}
                className={cx(!calm && 'origin-center motion-safe:animate-[pulse_3s_ease-in-out_infinite]')} style={{ animationDelay: `${i * 0.4}s` }}
              />
            ))}
            <ellipse cx="100" cy="104" rx="26" ry="15" fill="currentColor" opacity=".35" />
          </svg>
          <div ref={leaf} className="pointer-events-none absolute left-1/2 top-1/2 opacity-0" style={{ transform: 'translate(-50%, -82%)' }} data-testid="sd-leaf"><Leaf className="h-28" /></div>
          <div ref={fish} className="pointer-events-none absolute left-1/2 top-1/2 opacity-0" style={{ transform: 'translate(-50%, -62%)' }} data-testid="sd-fish"><Sprat className="w-44" /></div>
          <div ref={spray} className="pointer-events-none absolute left-1/2 top-1/2" aria-hidden="true">
            {DROPS.map((i) => <span key={i} className="absolute size-3 rounded-pill bg-cove opacity-0" />)}
          </div>
          {layer}
          {slip.layer}
        </div>
      </Pool>
      <ol className="grid flex-none grid-cols-5 gap-2" aria-label="Your five jumps">
        {state.caught.map((ms, i) => (
          <li key={i} className={cx('flex h-12 flex-col items-center justify-center rounded-control border-2 text-sm font-extrabold nums', ms >= 0 ? 'border-good bg-good-soft text-ink' : 'border-line bg-surface text-ink-3')}>
            {ms >= 0 ? <><TinyFish on />{ms}</> : <TinyFish on={state.dived[i] ? false : undefined} />}
          </li>
        ))}
      </ol>
    </div>
  );
}

function burst(host: HTMLDivElement | null, count: number): void {
  if (!host) return;
  [...host.children].slice(0, count).forEach((el, i) => {
    const x = (i - count / 2) * 22;
    const y = -70 - ((i * 37) % 60);
    el.animate([
      { transform: 'translate(0, 0) scale(1)', opacity: 0.9, easing: 'ease-out' },
      { transform: `translate(${x}px, ${y}px) scale(.9)`, opacity: 0.8, offset: 0.5, easing: 'ease-in' },
      { transform: `translate(${x * 1.4}px, 20px) scale(.5)`, opacity: 0 },
    ], { duration: 620 });
  });
}
