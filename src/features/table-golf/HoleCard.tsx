// The card between two holes, and this phone's memory of which ones have been put away (spec 3.5).
import { useCallback, useId, useRef, useState, type KeyboardEvent, type ReactElement } from 'react';
import { useReducedMotion } from '@/core/fx';
import { getPref, setPref } from '@/core/prefs';
import { Button, cx, useOverlayLayer } from '@/core/ui';
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import { Grid } from './Cards';
import { HOLE_CARD, TABLE, stroke } from './content';
import { holeLine } from './report';
import { CELLS, totalsOf } from './rules';
import type { GolfState } from './rules';
import { useCount } from './useCount';

const SEEN_KEY = 'table-golf.holes-seen';
const KEPT = 20;
const ALL_UP = CELLS.map(() => true);

/** The newest entries are the last ones. */
export function rememberHole(seen: Record<string, number>, matchId: string, holes: number): Record<string, number> {
  const { [matchId]: _old, ...others } = seen;
  return Object.fromEntries([...Object.entries(others), [matchId, holes]].slice(-KEPT)) as Record<string, number>;
}

/** Holes whose card has been put away. Kept on this device, in practice only while the table is open. */
export function useSeenHoles(matchId: string, solo: boolean, finished: number): [number, (holes: number) => void] {
  const [seen, setSeen] = useState(() => (solo ? finished : (getPref<Record<string, number>>(SEEN_KEY, {})[matchId] ?? 0)));
  const mark = useCallback((holes: number) => {
    setSeen(holes);
    if (!solo) setPref(SEEN_KEY, rememberHole(getPref<Record<string, number>>(SEEN_KEY, {}), matchId, holes));
  }, [matchId, solo]);
  return [seen, mark];
}

export function HoleCard({ view, me, names, still, compact, onClose }: {
  view: GolfState; me: Seat; names: [string, string]; still: boolean; compact: boolean; onClose(): void;
}): ReactElement {
  const n = view.holes.length;
  const hole = view.holes[n - 1]!;
  const them = otherSeat(me);
  const totals = totalsOf(view);
  const panel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const title = useId();
  const reduced = useReducedMotion();
  useOverlayLayer({ active: true, onClose, panel, initialFocus: button });
  const keepIn = (e: KeyboardEvent): void => {
    if (e.key !== 'Tab') return;
    e.preventDefault(); // there is one thing to press in here
    button.current?.focus();
  };
  const sums = (n > 1 || view.bonus.some((b) => b !== 0) ? HOLE_CARD.soFar : HOLE_CARD.first)(names[me], totals[me], names[them], totals[them]);
  return (
    <div className="absolute inset-0 z-[60] flex items-center justify-center bg-bg/80 px-3" data-hole-card={n}>
      <div
        ref={panel} role="dialog" aria-modal="true" aria-labelledby={title} tabIndex={-1} onKeyDown={keepIn}
        className={cx('ts-post flex max-h-full w-full max-w-[356px] flex-col overflow-y-auto rounded-card border border-line bg-surface shadow-pop outline-none', compact ? 'gap-1 p-2' : 'gap-2 p-3')} style={{ transform: 'none' }}
      >
        <h2 id={title} className={cx('text-center font-display leading-none', compact ? 'text-lg' : 'text-2xl')}>{HOLE_CARD.title(n)}</h2>
        <div className="flex justify-center gap-5">
          {([me, them] as const).map((seat) => (
            <Side key={seat} name={names[seat]} cards={hole.grids[seat]} strokes={hole.strokes[seat]} risk={hole.risk === seat} compact={compact} still={still || reduced} label={seat === me ? TABLE.myCards : TABLE.theirCards(names[seat])} />
          ))}
        </div>
        <p className={cx('text-center font-display leading-tight text-balance', compact ? 'text-base' : 'text-lg')} data-hole-line="">{holeLine(view.root, n, hole, names)}</p>
        <p className="nums text-center text-sm font-semibold text-ink-2" data-hole-totals="">{sums}</p>
        <Button ref={button} block className="sticky bottom-0 z-10 mt-0.5 min-h-12 shrink-0" onClick={onClose}>{HOLE_CARD.next(n + 1)}</Button>
      </div>
    </div>
  );
}

function Side({ name, cards, strokes, risk, compact, still, label }: {
  name: string; cards: readonly number[]; strokes: number; risk: boolean; compact: boolean; still: boolean; label: string;
}): ReactElement {
  const shown = useCount(strokes, 0, still);
  return (
    <div className="flex w-[136px] flex-col items-center gap-1">
      <p className="max-w-full truncate text-sm font-bold">{name}</p>
      <Grid zone={`counted-${name}`} who={label} cards={cards} up={ALL_UP} width={40} colGap={6} counted />
      <p className={cx('nums font-display leading-none font-bold', compact ? 'text-2xl' : 'text-3xl')} data-hole-strokes={strokes}>
        <span aria-hidden="true">{stroke(shown)}</span>
        <span className="sr-only">{stroke(strokes)}</span>
      </p>
      {risk && <p className="text-center text-xs leading-none text-ink-2">{HOLE_CARD.risk}</p>}
    </div>
  );
}
