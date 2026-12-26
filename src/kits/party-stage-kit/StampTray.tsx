import { useRef, useState } from 'react';
import type { JSX } from 'react';
import { StampGlyph } from './glyphs';
import { useStageLabels } from './labels';
import { isStampId, STAMP_IDS } from './logic';
import { cx, useLargeText, useMotion } from './parts';
import { partySfx } from './sfx';
import type { StampId, StampTrayProps } from './types';

const PRESS_GUARD_MS = 600;
const INK: Record<StampId, string> = { funniest: 'text-shell', sweetest: 'text-accent', unhinged: 'text-primary' };

/** One stamp for your partner's answer: three shapes, three words, at most one per round. */
export function StampTray(p: StampTrayProps): JSX.Element {
  const labels = useStageLabels();
  const motion = useMotion();
  const large = useLargeText();
  const given = isStampId(p.given) ? p.given : null;
  const [slam, setSlam] = useState<{ id: StampId; n: number } | null>(null);
  const lastPress = useRef(Number.NEGATIVE_INFINITY);
  const inert = p.disabled === true || given !== null;

  const press = (id: StampId) => {
    if (inert) return;
    const t = performance.now();
    if (t - lastPress.current < PRESS_GUARD_MS) return;
    lastPress.current = t;
    setSlam((s) => ({ id, n: (s?.n ?? 0) + 1 }));
    p.onStamp(id);
    partySfx.stamp();
  };

  return (
    <div role="group" data-stage="StampTray" className={cx('grid gap-2', large ? 'grid-cols-1' : 'grid-cols-3')}>
      {STAMP_IDS.map((id) => {
        const on = given === id;
        const slamming = motion && slam?.id === id;
        return (
          <button key={id} type="button" aria-pressed={on} aria-disabled={(inert && !on) || p.disabled || undefined} data-stamp={id}
            onClick={() => press(id)}
            className={cx('flex min-w-0 flex-col items-center gap-1.5 rounded-[1rem] py-1 text-ink', ((given && !on) || p.disabled) && 'opacity-50')}>
            <span className={cx('relative flex h-16 w-16 items-center justify-center rounded-full border-[3px]', INK[id],
              on ? 'border-current bg-surface' : 'border-line bg-surface shadow-card')}>
              <span key={slamming ? slam.n : 0} aria-hidden="true" className={cx('flex', slamming && 'psk-stamp')}>
                <StampGlyph id={id} size={40} />
              </span>
              {on ? <span aria-hidden="true" data-ink-ring="" className="absolute -inset-[0.4375rem] rounded-full border-2 border-dashed border-current opacity-60" /> : null}
              {slamming ? <span key={`r${slam.n}`} aria-hidden="true" className="psk-ink-ring absolute inset-0 rounded-full border-[3px] border-current" /> : null}
            </span>
            <span className="mt-1 text-center text-[0.8125rem] font-bold leading-tight">{labels.stamps[id]}</span>
          </button>
        );
      })}
    </div>
  );
}
