// One chart: whose waters, what is under the fog, and the strip of boats below it. Knows nothing about turns.
import { useCallback, useMemo, type ReactElement, type ReactNode } from 'react';
import { cx } from '@/core/ui';
import { Board, squareGrid, type Mark, type Token } from '@/kits/table-board-kit';
import { HIDDEN, type Seat } from '@/kits/table-core-kit';
import { BoatShape, EdgeNames, Enter, Fog, PebbleShape, Silhouette, VIEW_BOX } from './art';
import { SPOKEN, TEXT, boatName } from './content';
import type { DemoId } from './content';
import { FLEET, SIZE } from './fleet';
import { boatCells, cellName } from './rules';
import type { Boat, CellMark, Side } from './rules';

export const GRID = squareGrid(SIZE, SIZE, { coords: true });
/** Two rows of 44 px and the gaps next to the board. */
export const RESERVE_PX = 100;
export const ROW_STYLE = { maxWidth: `calc(var(--table-view-h, 100dvh) - ${RESERVE_PX}px)` };
const NO_TOKENS: Token[] = [];
const NONE: readonly number[] = [];
const PEBBLE: Partial<Token> = { kind: 'pebble' };
const pebbleArt = (): ReactElement => <PebbleShape />;

export interface ChartProps {
  side: Side;
  owner: Seat;
  /** My own chart: everything on it is mine to see. */
  mine: boolean;
  label: string;
  /** Fog on every cell nobody has looked at. */
  foggy: boolean;
  /** The match is over: the fog goes, in a wave. */
  lifting?: boolean;
  /** My pebbles, not thrown yet. */
  chosen?: readonly number[];
  hinted?: readonly number[];
  /** The boat that was found a moment ago. */
  settling?: number | null;
  onCell?(cell: number): void;
  /** Other boats than those in `side`, drawn instead (the draft while anchoring). */
  boats?: ReactNode;
  describeCell?(cell: number): string;
  overlay?: ReactNode;
  reserve?: number;
}

const boatOn = (side: Side, cell: number): Boat | undefined => side.boats.find((b) => boatCells(b, SIZE).includes(cell));

/** What the board says about a cell. It adds "hit", "miss" and "lined up" by itself. */
export function cellText(side: Side, mine: boolean, foggy: boolean, chosen: readonly number[], cell: number): string {
  const mark: CellMark = side.marks[cell]!;
  const boat = boatOn(side, cell);
  const parts = [cellName(cell)];
  if (chosen.includes(cell)) parts.push(SPOKEN.ready);
  else if (boat) {
    parts.push(mine ? SPOKEN.mine(boat.name, boat.len) : SPOKEN.theirs(boat.name));
    if (boat.sunk) parts.push(SPOKEN.found);
  } else if (mark === 1) parts.push(SPOKEN.splash);
  else if (mark === 3) parts.push(SPOKEN.cleared);
  else if (mark === 0) parts.push(foggy ? SPOKEN.fog : SPOKEN.water);
  return parts.join(', ');
}

export function Chart(p: ChartProps): ReactElement {
  const { side, owner, mine, foggy, lifting = false, chosen = NONE, hinted = NONE, settling = null } = p;
  const marks = useMemo((): Mark[] => [
    ...side.marks.flatMap((m, cell): Mark[] => (m === 2 ? [{ cell, kind: 'hit' }] : m === 1 ? [{ cell, kind: 'miss' }] : [])),
    ...chosen.map((cell): Mark => ({ cell, kind: 'ghost', side: owner === 0 ? 1 : 0, token: PEBBLE })),
    ...hinted.map((cell): Mark => ({ cell, kind: 'hint' })),
  ], [side.marks, chosen, hinted, owner]);
  const open = useMemo(() => side.marks.flatMap((m, cell) => (m === 0 ? [cell] : [])), [side.marks]);
  const describe = useCallback((cell: number) => cellText(side, mine, foggy, chosen, cell), [side, mine, foggy, chosen]);
  const covered = foggy || lifting;
  return (
    <div className="w-full" data-waters={mine ? 'mine' : 'theirs'}>
      <Board
        geometry={GRID} tokens={NO_TOKENS} marks={marks} renderToken={pebbleArt} label={p.label} reserve={p.reserve ?? RESERVE_PX}
        describeCell={p.describeCell ?? describe} onCell={p.onCell}
        overlay={
          <>
            {chosen.length > 0 && <Laid cells={chosen} />}
            {p.overlay}
          </>
        }
        underlay={
          <>
            {covered && <Fog cells={open} lifting={lifting} />}
            {p.boats ?? side.boats.map((b, i) => b.at !== HIDDEN && (
              <BoatShape key={`${i}-${b.sunk ? 'found' : 'afloat'}`} len={b.len} at={b.at} dir={b.dir} owner={owner} sunk={b.sunk} settling={settling === i || (!mine && !b.sunk)} />
            ))}
            {covered && <EdgeNames cells={open} />}
          </>
        }
      />
    </div>
  );
}

/** The pebbles in hand, solid: the board draws its own ghosts too pale to count on fog. */
function Laid({ cells }: { cells: readonly number[] }): ReactElement {
  return (
    <svg viewBox={VIEW_BOX} aria-hidden="true" className="absolute inset-0 block size-full overflow-visible">
      {cells.map((c) => (
        <g key={c} transform={`translate(${(c % SIZE) * 100 + 50} ${Math.floor(c / SIZE) * 100 + 50})`}>
          <Enter frames={[{ opacity: 0, transform: 'translateY(-26px) scale(1.25)' }, { opacity: 1, transform: 'none' }]} options={{ duration: 130, easing: 'ease-out' }}><PebbleShape /></Enter>
        </g>
      ))}
    </svg>
  );
}

// ---- the strip -----------------------------------------------------------------------------------------------

function boatLine(b: Boat, side: Side, mine: boolean): string {
  if (b.at === HIDDEN) return TEXT.stillOut(b.len);
  if (!mine) return b.sunk ? TEXT.foundBoat(b.name, b.len) : TEXT.neverFound(b.name, b.len);
  const hits = boatCells(b, SIZE).filter((c) => side.marks[c] === 2).length;
  return TEXT.myBoat(b.name, b.len, hits, b.sunk);
}
export const lineFor = (side: Side, mine: boolean, cell: number): string | null => {
  const boat = boatOn(side, cell);
  return boat ? boatLine(boat, side, mine) : null;
};

/** The five boats of the chart above, the found ones struck through. */
export function FleetStrip({ side, mine, onTell, children }: { side: Side; mine: boolean; onTell(line: string): void; children?: ReactNode }): ReactElement {
  return (
    <div className="flex h-11 w-full items-center justify-between gap-2" style={ROW_STYLE} data-strip>
      <div className="flex items-center gap-0.5">
        {side.boats.map((b, i) => (
          <button
            key={i} type="button" onClick={() => onTell(boatLine(b, side, mine))} aria-label={boatLine(b, side, mine)} data-found={b.sunk || undefined}
            className={cx('flex h-11 items-center rounded-sm px-1', b.sunk ? 'text-ink-3' : 'text-ink')}
          >
            <Silhouette len={b.len} sunk={b.sunk} px={11} />
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}

/** The names, once there is nothing left to hide (or on my own chart while I wait). */
export function NameRow({ side }: { side: Side }): ReactElement {
  return (
    <p className="flex min-h-11 w-full flex-wrap content-center items-center justify-center gap-x-2 text-center text-xs leading-4 text-ink-2" style={ROW_STYLE} aria-label={TEXT.names} data-names>
      {side.boats.map((b, i) => <span key={i} className={cx('whitespace-nowrap', b.sunk && 'line-through')}>{boatName(b.name)}</span>)}
    </p>
  );
}

/** One dot per pebble, full while it is still in my hand. */
export function PebbleDots({ all, left, note }: { all: number; left: number; note?: string }): ReactElement {
  return (
    <div className="flex shrink-0 flex-col items-end gap-1" role="img" aria-label={`${TEXT.inHand(left, all)}${note ? `. ${note}` : ''}`} data-pebbles={`${left}/${all}`}>
      <span className="flex gap-1.5">
        {Array.from({ length: all }, (_, i) => (
          <span key={i} className={cx('size-3.5 rounded-pill border-2 border-ink transition-colors', i < left ? 'bg-ink' : 'bg-transparent opacity-50')} />
        ))}
      </span>
      {note && <span className="text-xs leading-3 text-ink-2">{note}</span>}
    </div>
  );
}

// ---- pictures for the rules pages ----------------------------------------------------------------------------

const picture = (boats: [at: number, dir: 0 | 1, sunk: boolean, name: number][], hits: number[], misses: number[]): Side => ({
  placed: true,
  boats: boats.map(([at, dir, sunk, name], i) => ({ len: FLEET[i]!, at, dir, sunk, name })),
  marks: Array.from({ length: SIZE * SIZE }, (_, c): CellMark => (hits.includes(c) ? 2 : misses.includes(c) ? 1 : 0)),
});
const UNKNOWN: [number, 0, false, number] = [HIDDEN, 0, false, HIDDEN];

const DEMOS: Record<DemoId, { side: Side; mine: boolean; label: string }> = {
  fleet: { side: picture([[9, 0, false, 0], [31, 1, false, 1], [34, 0, false, 2], [49, 0, false, 3], [61, 0, false, 4]], [], []), mine: true, label: 'Five boats at anchor on your own chart' },
  volley: { side: picture([UNKNOWN, UNKNOWN, UNKNOWN, UNKNOWN, UNKNOWN], [35], [18, 45]), mine: false, label: 'Fog, two splashes and one hit' },
  found: { side: picture([UNKNOWN, [26, 0, true, 9], UNKNOWN, UNKNOWN, UNKNOWN], [26, 27, 28, 45], [19, 36, 52]), mine: false, label: 'A found sloop, and one more hit nearby' },
  touching: { side: picture([[18, 0, false, 10], [27, 0, false, 11], [40, 1, false, 12], [6, 1, false, 13], [62, 0, false, 14]], [], []), mine: true, label: 'A ketch and a sloop lying side by side' },
};

export function DemoChart({ id }: { id: DemoId }): ReactElement {
  const { side, mine, label } = DEMOS[id];
  return (
    <div style={{ width: 196, ['--table-view-h' as string]: '196px' }}>
      <Chart side={side} owner={mine ? 0 : 1} mine={mine} foggy={!mine} label={label} reserve={0} />
    </div>
  );
}

