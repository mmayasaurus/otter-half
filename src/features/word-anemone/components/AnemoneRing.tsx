// The anemone, seen from above: a round heart, six bulbs on curved stalks. Every letter is a real button.
import { useRef, useSyncExternalStore } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { floatText, useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { copy } from '../data/copy';
import type { Mood } from '../hooks/useBoard';

const TILT = [4, -3, 5, -4, 3, -5];
const REACH = [0, 6, -4, 5, -3, 4];
const BEND = [9, -8, 7, -9, 8, -7];

function ringSize(): number {
  if (typeof window === 'undefined') return 300;
  return Math.max(248, Math.min(window.innerWidth - 48, 320, window.innerHeight - 400));
}
function onResize(fn: () => void): () => void {
  window.addEventListener('resize', fn);
  return () => window.removeEventListener('resize', fn);
}

/** Where petal k sits, in px from the centre of a ring of side `size`. */
function place(k: number, size: number): { angle: number; r: number; x: number; y: number } {
  const angle = ((-90 + 60 * k + TILT[k]) * Math.PI) / 180;
  const r = 0.36 * size + REACH[k] * (size / 320);
  return { angle, r, x: Math.cos(angle) * r, y: Math.sin(angle) * r };
}

/** A tapered, slightly bent stalk from under the heart to the bulb. */
function stalk(k: number, size: number): string {
  const { angle, r } = place(k, size);
  const c = size / 2;
  const at = (along: number, across: number): string =>
    `${(c + Math.cos(angle) * along - Math.sin(angle) * across).toFixed(1)} ${(c + Math.sin(angle) * along + Math.cos(angle) * across).toFixed(1)}`;
  const from = 0.1 * size;
  const mid = (from + r) / 2;
  const bend = BEND[k] * (size / 320);
  return `M${at(from, -5)} Q${at(mid, bend - 3.6)} ${at(r, -2.5)} L${at(r, 2.5)} Q${at(mid, bend + 3.6)} ${at(from, 5)} Z`;
}

/** The ring without buttons: day cards, archive rows, previews, the widget. No letters: a blank one. */
export function MiniRing({ letters, size = 96, crown, className }: { letters: string; size?: number; crown?: boolean; className?: string }) {
  const c = size / 2;
  const showLetters = size >= 72;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} className={cx('wan-mini', className)} aria-hidden="true">
      {TILT.map((_, k) => {
        const p = place(k, size);
        const ch = letters[k + 1] ?? '';
        return (
          <g key={k}>
            <path d={stalk(k, size)} className="wan-stalk" />
            <circle cx={c + p.x} cy={c + p.y} r={0.107 * size} className="wan-bulb" />
            {showLetters && <text x={c + p.x} y={c + p.y} dy="0.36em" fontSize={size * 0.11} className="wan-mini-letter">{ch.toUpperCase()}</text>}
          </g>
        );
      })}
      <circle cx={c} cy={c} r={0.14 * size} className="wan-core" />
      {showLetters && <text x={c} y={c} dy="0.36em" fontSize={size * 0.15} className="wan-mini-letter" data-heart="true">{(letters[0] ?? '').toUpperCase()}</text>}
      {crown && <Crown x={c} y={c - 0.15 * size} size={0.2 * size} />}
    </svg>
  );
}

/** A small crown of kelp: three fronds and a ribbon. */
export function Crown({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 40})`} className="wan-crown">
      <path d="M-18 2C-20-8-17-13-14-16-12-10-9-6-6-4-6-12-3-18 0-22 3-18 6-12 6-4 9-6 12-10 14-16 17-13 20-8 18 2 8 6-8 6-18 2Z" />
      <circle cx="0" cy="-13" r="2.2" />
    </g>
  );
}

export interface AnemoneRingProps {
  heart: string;
  /** the six petals, slot by slot */
  order: string;
  /** counts up on every sway */
  swirl: number;
  idle: boolean;
  mood: Mood;
  moodKey: number;
  spelled: string | null;
  crowned: boolean;
  disabled?: boolean;
  onLetter: (ch: string) => void;
  /** drawn over the water but under the petals */
  behind?: ReactNode;
  children?: ReactNode;
}

export function AnemoneRing({ heart, order, swirl, idle, mood, moodKey, spelled, crowned, disabled, onLetter, behind, children }: AnemoneRingProps) {
  const size = useSyncExternalStore(onResize, ringSize, () => 300);
  const still = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const c = size / 2;
  const tap = (ch: string, el: HTMLElement): void => {
    onLetter(ch);
    if (!still) floatText(ch.toUpperCase(), el, { size: 20, rise: 74, duration: 520, color: ch === heart ? 'var(--oh-accent)' : 'var(--oh-ink)' });
  };
  const spellDelay = (ch: string): CSSProperties => (spelled ? ({ '--spell': `${Math.max(0, spelled.indexOf(ch)) * 90}ms` } as CSSProperties) : {});
  return (
    <div
      ref={box}
      className="wan-ring"
      data-idle={idle && !still && !mood ? 'true' : undefined}
      data-still={still ? 'true' : undefined}
      data-mood={mood ?? undefined}
      data-beat={moodKey % 2}
      style={{ width: size, height: size }}
    >
      <span className="wan-pool" aria-hidden="true" />
      {behind}
      <div className="wan-petals" data-swirl={swirl === 0 ? undefined : swirl % 2 === 0 ? 'even' : 'odd'}>
        {[...order].map((ch, k) => {
          const p = place(k, size);
          const d = 0.215 * size;
          return (
            <div key={k} className="wan-arm" style={{ '--sway-time': `${4 + ((k * 7) % 5) * 0.45}s`, '--sway-from': `${-(k * 0.9)}s` } as CSSProperties}>
              <svg viewBox={`0 0 ${size} ${size}`} className="wan-arm-art" aria-hidden="true">
                <path d={stalk(k, size)} className="wan-stalk" />
              </svg>
              <button
                type="button"
                className="wan-petal"
                aria-label={copy.petalLabel(ch)}
                disabled={disabled}
                style={{ width: d, height: d, left: c + p.x - d / 2, top: c + p.y - d / 2, fontSize: size * 0.105, '--px': `${-p.x * 0.3}px`, '--py': `${-p.y * 0.3}px`, ...spellDelay(ch) } as CSSProperties}
                onClick={(e) => tap(ch, e.currentTarget)}
              >
                <span className="wan-petal-letter">{ch.toUpperCase()}</span>
              </button>
            </div>
          );
        })}
      </div>
      <button
        type="button"
        className="wan-heart"
        aria-label={copy.heartLabel(heart)}
        disabled={disabled}
        style={{ width: 0.28 * size, height: 0.28 * size, fontSize: size * 0.145, ...spellDelay(heart) }}
        onClick={(e) => tap(heart, e.currentTarget)}
      >
        <span>{heart.toUpperCase()}</span>
        <i aria-hidden="true" />
      </button>
      {mood === 'gulp' && !still && <span key={`gulp${moodKey}`} className="wan-ripple" aria-hidden="true" />}
      {mood === 'bloom' && <span key={`bloom${moodKey}`} className="wan-ripple" data-big="true" aria-hidden="true" />}
      {crowned && (
        <svg viewBox="0 0 80 60" className="wan-crown-art" style={{ width: 0.2 * size, top: c - 0.24 * size }} aria-hidden="true">
          <Crown x={40} y={46} size={64} />
        </svg>
      )}
      {children}
    </div>
  );
}
