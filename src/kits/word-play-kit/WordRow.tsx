import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '@/core/fx';
import type { Mark, MemberId } from '@/kits/word-kit';
import { copy } from './copy';
import { wordFx } from './fx';
import { Pebble } from './LetterTile';
import { guessLabel, MARK_RANK, showLetter } from './marks';
import { useOwnerStyle } from './owner';
import { useShake } from './pebble';
import './play.css';

/** Tide-wash timing: tiles start 110 ms apart; each takes 260 ms and changes at its lowest point. */
export const WASH_STEP_MS = 110;
export const WASH_TILE_MS = 260;
const WASH_LOW_MS = 117;
const STILL_MS = 120;
const CAP = { sm: 32, md: 44, lg: 56 } as const;

export function rowGap(length: number, cap: number): number {
  if (length >= 13) return 2;
  return cap < 40 || length >= 8 ? 4 : 6;
}

export interface WordRowProps {
  /** 2 to 15 */
  length: number;
  /** letters.length <= length; the rest are empty slots */
  letters: string[];
  /** same length as `length`; when set the row is a finished guess */
  marks?: Mark[];
  /** shows the cursor slot (first empty) with a soft pulse */
  active?: boolean;
  /** true, or a counter that re-triggers the wobble each time it changes */
  shake?: boolean | number;
  /** cap; default 'lg'. The row always shrinks to fit its container */
  size?: 'sm' | 'md' | 'lg';
  /** play the tide-wash when `marks` first appears; default true. 'mount' also plays it for a row that mounts marked */
  reveal?: boolean | 'mount';
  onRevealDone?: () => void;
  /** slot indices drawn in the locked state (given or hinted letters) */
  locked?: number[];
  owner?: MemberId;
  label?: string;
}

/** A guess or a word in progress, laid out in pebbles. */
export function WordRow({
  length, letters, marks, active, shake, size = 'lg', reveal = true, onRevealDone, locked, owner, label,
}: WordRowProps) {
  const still = useReducedMotion();
  const styleOf = useOwnerStyle();
  const box = useRef<HTMLDivElement>(null);
  const flash = useShake(box, shake, still);

  // `settled`: these marks have been shown. Marks that arrive later wash in once.
  const [settled, setSettled] = useState(marks !== undefined && reveal !== 'mount');
  const [stamped, setStamped] = useState(0);
  if (!marks && settled) setSettled(false);
  if (marks && !settled && reveal === false) setSettled(true);
  const washing = marks !== undefined && !settled && reveal !== false;

  const latest = useRef({ marks, onRevealDone });
  useEffect(() => {
    latest.current = { marks, onRevealDone };
  });
  useEffect(() => {
    const row = latest.current.marks;
    if (!washing || !row) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const after = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
    setStamped(still ? row.length : 0);
    if (still) wordFx.reveal(row.reduce((a, b) => (MARK_RANK[b] > MARK_RANK[a] ? b : a)), 0);
    else {
      row.forEach((mark, i) =>
        after(i * WASH_STEP_MS + WASH_LOW_MS, () => {
          setStamped(i + 1);
          wordFx.reveal(mark, i);
        }),
      );
    }
    after(still ? STILL_MS : (length - 1) * WASH_STEP_MS + WASH_TILE_MS, () => {
      setSettled(true);
      latest.current.onRevealDone?.();
    });
    return () => timers.forEach(clearTimeout);
  }, [washing, still, length]);

  const cap = CAP[size];
  const slots = Array.from({ length }, (_, i) => letters[i] ?? '');
  const cursorAt = active && !marks && letters.length < length ? letters.length : -1;
  const empty = length - letters.length;
  const spelled = letters.map((ch, i) => showLetter(ch) + (locked?.includes(i) ? ' locked' : ''));
  const shownMarks = marks && !washing ? marks : undefined;
  let name = shownMarks
    ? copy.row.guess(guessLabel(slots, shownMarks))
    : copy.row.word([...spelled, ...(empty > 0 ? [copy.row.empty(empty)] : [])].join(', '));
  if (owner !== undefined) name = `${name} ${styleOf(owner).name}.`;

  return (
    <div
      ref={box}
      className="wpk-row"
      role="img"
      aria-label={label ?? name}
      aria-busy={washing || undefined}
      data-flash={flash ? 'true' : undefined}
      data-still={still ? 'true' : undefined}
      style={{ gridTemplateColumns: `repeat(${length}, minmax(0, ${cap}px))`, gap: rowGap(length, cap) }}
    >
      {slots.map((ch, i) => (
        <span
          key={i}
          className={washing ? 'wpk-wash' : undefined}
          style={{ display: 'grid', animationDelay: washing && !still ? `${i * WASH_STEP_MS}ms` : undefined }}
        >
          <Pebble
            letter={ch}
            size="fill"
            index={i}
            mark={marks && (!washing || i < stamped) ? marks[i] : undefined}
            state={locked?.includes(i) ? 'locked' : 'idle'}
            owner={owner !== undefined && ch && i === length - 1 ? owner : undefined}
            cursor={i === cursorAt}
            decorative
          />
        </span>
      ))}
    </div>
  );
}
