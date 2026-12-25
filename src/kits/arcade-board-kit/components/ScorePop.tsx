// Score pops: a little number that swells with the chain, rises and fades. Purely visual (aria-hidden); the
// shell's HUD announces scores.

import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useCalmEffects } from '../juice';

export interface ScorePopProps {
  /** CSS px relative to the nearest positioned ancestor; the pop is centred on this point. */
  x: number;
  y: number;
  /** Numbers get a leading '+' and locale grouping; strings are shown as given. */
  value: number | string;
  /** Cascade step or combo count. Grows the text, and from 2 up shows a small "x N" pill. */
  chain?: number;
  /** Default 'score' (ink). */
  tone?: 'score' | 'good' | 'pearl';
  onDone?: () => void;
}

const POP_MS = 700;
const CALM_MS = 500;
const RISE_PX = 36;

const TONES = { score: 'text-ink', good: 'text-good', pearl: 'text-pearl' } as const;

export function formatPop(value: number | string): string {
  if (typeof value === 'string') return value;
  if (!Number.isFinite(value)) return '';
  const text = Math.abs(value).toLocaleString();
  return value < 0 ? `\u2212${text}` : `+${text}`;
}

export function ScorePop({ x, y, value, chain = 0, tone = 'score', onDone }: ScorePopProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  const calm = useCalmEffects();
  // The look is decided when the pop appears; switching calm effects mid-flight must not restart it.
  const calmAtStart = useRef(calm).current;
  const boost = Math.min(6, Math.max(0, Math.floor(Number.isFinite(chain) ? chain : 0)));

  useLayoutEffect(() => {
    const el = ref.current;
    const ms = calmAtStart ? CALM_MS : POP_MS;
    let animation: Animation | null = null;
    if (el && typeof el.animate === 'function') {
      const settle = 120 / POP_MS;
      const place = (rise: number, scale: number) => `translate(-50%, -50%) translateY(${-rise}px) scale(${scale})`;
      animation = el.animate(
        calmAtStart
          ? [{ opacity: 1 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }]
          : [
              { opacity: 1, transform: place(0, 0.7), easing: 'ease-out' },
              { opacity: 1, transform: place(RISE_PX * 0.3, 1 + 0.08 * boost), offset: settle, easing: 'ease-out' },
              { opacity: 1, transform: place(RISE_PX * 0.62, 1), offset: 0.4, easing: 'ease-out' },
              { opacity: 0, transform: place(RISE_PX, 1) },
            ],
        { duration: ms, fill: 'forwards' },
      );
    }
    const timer = setTimeout(() => done.current?.(), ms);
    return () => {
      clearTimeout(timer);
      animation?.cancel();
    };
  }, [calmAtStart, boost]);

  return (
    <span
      ref={ref}
      aria-hidden="true"
      data-score-pop=""
      className={`pointer-events-none absolute z-10 inline-flex items-center gap-1 whitespace-nowrap font-display font-bold leading-none ${TONES[tone]}`}
      style={{
        left: x,
        top: y,
        transform: 'translate(-50%, -50%)',
        fontSize: 18 + 2 * boost,
        // A halo in the surface colour keeps the number legible over any board art.
        textShadow:
          '0 0 2px var(--color-surface), 0 0 4px var(--color-surface), 1px 1px 1px var(--color-surface), -1px -1px 1px var(--color-surface), 1px -1px 1px var(--color-surface), -1px 1px 1px var(--color-surface)',
      }}
    >
      {formatPop(value)}
      {chain >= 2 && (
        <span className="rounded-pill bg-surface px-1.5 py-0.5 font-body text-ink-2 shadow-card" style={{ fontSize: 12, textShadow: 'none' }}>
          {`\u00d7${Math.floor(chain)}`}
        </span>
      )}
    </span>
  );
}

interface PopEntry {
  key: number;
  x: number;
  y: number;
  value: number | string;
  chain?: number;
}

/**
 * A pool of score pops. `pop(x, y, value, chain?)` adds one (its identity is stable); render `layer` inside the
 * positioned playfield wrapper. The oldest pops are dropped beyond `max` (default 6).
 */
export function useScorePops(max = 6): {
  pop: (x: number, y: number, value: number | string, chain?: number) => void;
  layer: ReactNode;
} {
  const [pops, setPops] = useState<PopEntry[]>([]);
  const nextKey = useRef(1);
  const limit = useRef(max);
  limit.current = Math.max(1, Math.floor(max));

  const pop = useCallback((x: number, y: number, value: number | string, chain?: number) => {
    const entry: PopEntry = { key: nextKey.current++, x, y, value, chain };
    setPops((list) => [...list, entry].slice(-limit.current));
  }, []);
  const remove = useCallback((key: number) => setPops((list) => list.filter((p) => p.key !== key)), []);

  const layer = useMemo<ReactNode>(
    () =>
      pops.map((p) => (
        <ScorePop key={p.key} x={p.x} y={p.y} value={p.value} chain={p.chain} onDone={() => remove(p.key)} />
      )),
    [pops, remove],
  );
  return { pop, layer };
}
