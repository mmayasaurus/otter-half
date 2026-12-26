// "We're talking": the app goes dark and quiet. One button leads back; everything else ignores a pocket.
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { now } from '@/core/sdk';
import { useReducedMotion } from '@/core/fx';
import { Button, useOverlayLayer } from '@/core/ui';
import { renderText } from '@/kits/us-prompt-kit';
import { talkLine } from './copy';
import { FlameRow } from './parts/FlameRow';
import { Lantern } from './parts/Lantern';
import type { SessionDoc } from './session';
import { useCouple } from './useCouple';

const LINE_MS = 24_000;
/** Twelve slow lights, always in the same places: [left %, top %, drift, seconds, delay]. */
const FLIES: [number, number, string, number, number][] = [
  [8, 62, '2rem', 13, 0], [18, 34, '-1.5rem', 16, 3], [27, 78, '2.5rem', 15, 6], [36, 22, '1rem', 18, 1], [46, 86, '-2rem', 14, 8], [58, 16, '2rem', 17, 4],
  [66, 72, '-2.5rem', 13, 2], [74, 30, '1.5rem', 16, 9], [83, 56, '-1rem', 15, 5], [90, 80, '-2rem', 18, 7], [12, 88, '1.5rem', 17, 10], [92, 24, '-1.5rem', 14, 11],
];

export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function TalkOverlay({ text, seed, i, since, flame, onBack }: {
  /** the raw card text */
  text: string;
  seed: string;
  i: number;
  since: number;
  /** a session also shows who holds the flame */
  flame?: Pick<SessionDoc, 'sid' | 'firstUp' | 'flame'>;
  onBack(): void;
}): ReactElement {
  const { me, partnerName } = useCouple();
  const still = useReducedMotion();
  const panel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [time, setTime] = useState(now);
  useEffect(() => {
    const timer = setInterval(() => setTime(now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useOverlayLayer({ active: true, onClose: onBack, panel, initialFocus: button });
  const spent = Math.max(0, time - since);

  return createPortal(
    <div ref={panel} className="dk-talk oh-night" role="dialog" aria-modal="true" aria-label="We're talking" tabIndex={-1}>
      {!still && FLIES.map(([left, top, x, t, d]) => (
        <span key={`${left}-${top}`} className="dk-fly" aria-hidden="true" style={{ left: `${left}%`, top: `${top}%`, '--x': x, '--t': `${t}s`, '--d': `${d}s` } as CSSProperties} />
      ))}
      <div className="relative flex min-h-full w-full max-w-md flex-col items-center gap-6 px-6 pt-safe pb-safe">
        <p className="pt-8 text-center font-display text-lg leading-snug text-ink-2 text-balance [overflow-wrap:anywhere]">
          {renderText(text, { me: me.name, partner: partnerName })}
        </p>
        <div className="flex flex-1 flex-col items-center justify-center gap-6 py-6">
          <Lantern size={112} />
          <p className="font-display text-3xl tabular-nums text-ink-3" role="timer" aria-live="off">{clock(spent)}</p>
          <p className="max-w-xs text-center text-base text-ink-2 text-balance">{talkLine(seed, i, Math.floor(spent / LINE_MS))}</p>
        </div>
        {flame && <FlameRow s={flame} i={i} hints={false} />}
        <Button ref={button} variant="secondary" size="lg" block className="mb-5" onClick={onBack}>Back to the cards</Button>
      </div>
    </div>,
    document.body,
  );
}
