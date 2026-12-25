// The board of Three in a Row: nine real buttons, hand-drawn shell and star marks, a highlight on the latest
// move and on the winning line. Everything it knows comes in through BoardProps — it keeps no game state.
import clsx from 'clsx';
import { motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { highlightKeys, type BoardProps } from '@/core/match';
import { MARK_NAMES, type Move, type State } from './rules';
import type { Seat } from '@/core/match';

/** Seat 0: a scallop shell. Seat 1: a sea star. Different shapes and colours, so colour is never the only cue. */
export function Mark({ seat, className }: { seat: Seat; className?: string }) {
  if (seat === 0) {
    return (
      <svg viewBox="0 0 48 48" className={clsx('text-primary', className)} aria-hidden="true">
        <path d="M24 40 6.5 21.5a18.5 18.5 0 0 1 35 0L24 40Z" fill="currentColor" />
        <g className="stroke-surface" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity="0.85">
          <path d="M24 37V8" />
          <path d="M24 37 15.5 10.5" />
          <path d="M24 37 32.5 10.5" />
          <path d="M24 37 9 17" />
          <path d="M24 37 39 17" />
        </g>
        <rect x="18.5" y="37" width="11" height="6" rx="3" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" className={clsx('text-accent', className)} aria-hidden="true">
      <path
        d="M24 5.5 29.2 18l13.3 1.2-10.1 8.9 3.1 13.2L24 34.2l-11.5 7.1 3.1-13.2L5.5 19.2 18.8 18 24 5.5Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <g className="fill-surface" opacity="0.85">
        <circle cx="24" cy="15" r="1.6" />
        <circle cx="24" cy="24" r="2" />
        <circle cx="15.5" cy="21.5" r="1.5" />
        <circle cx="32.5" cy="21.5" r="1.5" />
        <circle cx="18.5" cy="32" r="1.5" />
        <circle cx="29.5" cy="32" r="1.5" />
      </g>
    </svg>
  );
}

const ROWS = ['top', 'middle', 'bottom'];
const COLS = ['left', 'centre', 'right'];

export default function Board({ state, mySeat, myTurn, play, players, lastMove, busy, status }: BoardProps<State, Move>) {
  const reduced = useReducedMotion();
  const latest = highlightKeys(lastMove, (move) => [move.cell]);
  const winning = new Set(state.line ?? []);
  const over = status !== 'active';

  const owner = (seat: Seat): string => {
    const who = players[seat];
    return who.kind === 'me' ? 'yours' : `${who.name}'s`;
  };

  const tap = async (cell: number) => {
    haptics.tap();
    const ok = await play({ cell });
    if (ok) sfx.play('place');
    else haptics.error();
  };

  return (
    <div className="flex w-full flex-col items-center gap-4">
      <div
        role="group"
        aria-label="Board, three by three"
        className="grid aspect-square w-full max-w-[21rem] grid-cols-3 gap-2.5 rounded-card bg-primary-soft p-2.5 shadow-card"
      >
        {state.cells.map((value, cell) => {
          const free = value === null;
          const playable = free && myTurn && !busy;
          const where = `${ROWS[Math.floor(cell / 3)]} ${COLS[cell % 3]}`;
          const label = free ? `${where}, empty` : `${where}, ${MARK_NAMES[value].toLowerCase().replace(/s$/, '')}, ${owner(value)}`;
          return (
            <button
              key={cell}
              type="button"
              aria-label={label}
              aria-disabled={!playable}
              data-cell={cell}
              data-mark={value === null ? 'none' : value === 0 ? 'shell' : 'star'}
              onClick={playable ? () => void tap(cell) : undefined}
              className={clsx(
                'relative flex aspect-square items-center justify-center rounded-control bg-surface outline-none transition-colors',
                'focus-visible:ring-4 focus-visible:ring-primary/50',
                playable && 'cursor-pointer active:bg-surface-2',
                !playable && 'cursor-default',
                latest.has(String(cell)) && !winning.has(cell) && 'ring-[3px] ring-accent/70',
                winning.has(cell) && 'bg-good-soft ring-[3px] ring-good',
                over && !winning.has(cell) && !free && 'opacity-70',
              )}
            >
              {value !== null && (
                <motion.span
                  className="block h-[62%] w-[62%]"
                  initial={reduced ? false : { scale: 0.3, rotate: -25, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 18 }}
                >
                  <Mark seat={value} className="h-full w-full" />
                </motion.span>
              )}
              {playable && <span className="h-2.5 w-2.5 rounded-pill bg-line-strong" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      {mySeat !== null && (
        <p className="flex items-center gap-2 text-sm text-ink-2">
          <Mark seat={mySeat} className="h-5 w-5" />
          <span>
            You play <strong className="font-semibold text-ink">{MARK_NAMES[mySeat]}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <Mark seat={mySeat === 0 ? 1 : 0} className="h-5 w-5" />
          <span>{players[mySeat === 0 ? 1 : 0].name}</span>
        </p>
      )}
    </div>
  );
}
