// The other player, in one row: name, total, drawers left and their dice. Their moves play here, never in my tray.
import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { ChevronDown } from 'lucide-react';
import { sfx } from '@/core/fx';
import { cx } from '@/core/ui';
import type { Seat } from '@/kits/table-core-kit';
import { ALOUD, STRIP } from './content';
import { MiniDice, SeatMark } from './marks';
import { doneOf, heldOf, isFull, openBoxes, totalOf } from './rules';
import type { YachtState } from './rules';

/** At normal speed. The line stays a little longer than the motion, long enough to be read. */
export const STRIP_MS = { roll: 450, score: 500 };
const LINE_MS = 1800;
const TICK_MS = 75;

interface Act { kind: 'roll' | 'score'; line: string; five: boolean }

export interface PartnerStripProps {
  frame: YachtState;
  them: Seat;
  name: string;
  /** Practice: the Tide's dice are in the big tray, so the row has room for my best card. */
  tide: boolean;
  best: number | null;
  pace: number;
  still: boolean;
  onOpen(): void;
}

const list = (values: readonly number[]): string => (values.length < 2 ? values.join('') : `${values.slice(0, -1).join(', ')} and ${values[values.length - 1]}`);

export function PartnerStrip({ frame, them, name, tide, best, pace, still, onOpen }: PartnerStripProps): ReactElement {
  const hand = frame.hands[them];
  const done = doneOf(frame, them);
  const now = { done, rolls: hand.rolls, dice: hand.dice.join('') };
  const before = useRef(now);
  const [act, setAct] = useState<Act | null>(null);
  /** The faces that flicker while a roll of theirs settles; a fixed pattern, never real values. */
  const [tick, setTick] = useState<number | null>(null);

  useEffect(() => {
    const was = before.current;
    before.current = now;
    if (tide) return;
    const rolled = done === was.done && hand.rolls > was.rolls;
    const scored = done > was.done;
    // a mount or an undo: simply show where things stand
    if (!rolled && !scored) {
      if (done < was.done || hand.rolls < was.rolls) setAct(null);
      return;
    }
    let line: string;
    if (rolled) {
      const kept = hand.dice.filter((_, i) => hand.kept[i] === '1');
      line = kept.length > 0 ? STRIP.kept(name, list(kept)) : STRIP.rolled(name);
    } else {
      const last = frame.log.findLast(([seat]) => seat === them)!;
      line = STRIP.put(name, last[3], last[1]);
    }
    setAct({ kind: rolled ? 'roll' : 'score', line, five: rolled && new Set(hand.dice).size === 1 });
    sfx.play(rolled ? 'dice' : 'place', { volume: 0.25 });
    const timers = [setTimeout(() => setAct(null), LINE_MS)];
    let ticker: ReturnType<typeof setInterval> | undefined;
    if (rolled && pace > 0 && !still) {
      setTick(0);
      ticker = setInterval(() => setTick((t) => (t ?? 0) + 1), TICK_MS);
      timers.push(setTimeout(() => {
        clearInterval(ticker);
        setTick(null);
      }, STRIP_MS.roll * pace));
    }
    return () => {
      timers.forEach(clearTimeout);
      clearInterval(ticker);
      setTick(null);
    };
    // their commits are the only trigger
  }, [done, hand.rolls, now.dice]);

  const kept = heldOf(hand.kept);
  const faces = tick === null ? undefined : hand.dice.map((_, i) => (kept[i] ? null : ((i * 2 + tick) % 6) + 1));
  const left = openBoxes(frame, them).length;
  const state = isFull(frame, them) ? STRIP.finished : STRIP.left(left);
  const total = totalOf(frame, them);
  return (
    <div className="relative z-10 h-9 shrink-0">
      <button
        type="button" onClick={onOpen} aria-label={ALOUD.strip(name, total, state)} aria-haspopup="dialog" data-strip={act?.kind ?? 'rest'} data-strip-rolls={hand.rolls}
        className={cx(
          '@container absolute inset-x-0 top-0 flex flex-col justify-center overflow-hidden rounded-control bg-surface px-3 text-left shadow-card transition-[height] duration-200 after:absolute after:-inset-1',
          act ? 'h-14' : 'h-9', act?.five && !still && tick === null && 'ty-hop',
        )}
      >
        <span className="flex h-7 w-full items-center gap-1.5 text-sm leading-5">
          <SeatMark seat={them} size={9} className="text-ink-2" />
          <span className="min-w-0 truncate font-bold">{name}</span>
          <span className="nums shrink-0 font-display text-base font-bold">{total}</span>
          <span className="shrink-0 text-[13px] text-ink-2">
            {'· '}
            {tide || left === 0 ? state : <><span className="@max-[330px]:hidden">{state}</span><span className="@min-[330px]:hidden">{STRIP.leftShort(left)}</span></>}
            {tide && best !== null && ` · ${STRIP.yourBest(best)}`}
          </span>
          <span className="ml-auto flex items-center gap-1 pl-1">
            {!tide && <MiniDice dice={hand.dice} kept={kept} faces={faces} size={18} />}
            <ChevronDown size={16} className="shrink-0 text-ink-3" aria-hidden="true" />
          </span>
        </span>
        {act && <span key={act.line} className={cx('block w-full truncate text-[13px] leading-5 font-semibold text-ink-2', !still && 'ty-enter')} data-strip-line>{act.line}</span>}
      </button>
    </div>
  );
}
