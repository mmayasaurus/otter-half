// The board in layers: the base (premium cells and played tiles, drawn once per move), what a play stirs up, and my
// unplayed tiles. One hit surface: every tap lands on a cell of the base and is read from `data-cell`.
import { memo, useEffect, useMemo, useRef } from 'react';
import type { CSSProperties, KeyboardEvent, MouseEvent, ReactNode, RefObject } from 'react';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { LetterTile } from '@/kits/word-play-kit';
import { MOORING_CELL, PREMIUM_INFO, colOf, rowOf, tileValue } from '@/kits/word-tiles-kit';
import type { HistoryEntry, TileState } from '@/kits/word-tiles-kit';
import { TIMING } from '../config';
import type { Draft } from '../game/draft';
import { cellLabel, draftLabel, wordBox } from '../game/view';
import './raft.css';

/** A move that has just been played (it settles) or has just arrived (it drops in). */
export interface Fresh {
  index: number;
  mine: boolean;
}
export interface BoardBaseProps {
  state: TileState;
  /** By seat, for screen readers. */
  names: readonly [string, string];
  /** By seat; null for a visiting otter, which gets a plain bar. */
  owners: readonly [string | null, string | null];
  /** The move whose tiles carry their owner's bar. */
  marked: number | null;
  fresh: Fresh | null;
  /** The move being pointed out from the turn log. */
  pulsing: number | null;
  showValues: boolean;
  premiumLabels: boolean;
  onCell(cell: number): void;
  gridRef: RefObject<HTMLDivElement | null>;
}

const at = (cell: number): string => `translate3d(calc(${colOf(cell)} * (var(--cell) + 1px)), calc(${rowOf(cell)} * (var(--cell) + 1px)), 0)`;
const placedCells = (entry: HistoryEntry | undefined): number[] => (entry?.move.kind === 'place' ? entry.move.tiles.map((t) => t.cell) : []);

export const BoardBase = memo(function BoardBase(p: BoardBaseProps) {
  const { state, fresh } = p;
  const { rules, board } = state;
  const entry = fresh ? state.history[fresh.index] : undefined;
  const landing = placedCells(entry);
  const swells = new Set(entry?.premiumsHit.filter((h) => h.premium === 'swell').map((h) => h.cell));

  const onClick = (e: MouseEvent<HTMLDivElement>): void => {
    const cell = (e.target as Element).closest<HTMLElement>('[data-cell]')?.dataset.cell;
    if (cell !== undefined) p.onCell(Number(cell));
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    const from = Number((e.target as HTMLElement).dataset.cell);
    const step = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
    if (!step || Number.isNaN(from)) return;
    e.preventDefault();
    const [row, col] = [rowOf(from) + step[0]!, colOf(from) + step[1]!];
    if (row < 0 || col < 0 || row >= rules.size || col >= rules.size) return;
    const next = e.currentTarget.querySelector<HTMLElement>(`[data-cell="${row * rules.size + col}"]`);
    e.currentTarget.querySelector('[tabindex="0"]')?.setAttribute('tabindex', '-1');
    next?.setAttribute('tabindex', '0');
    next?.focus();
  };

  return (
    <div ref={p.gridRef} className="rt-grid" role="grid" aria-label="The raft" aria-rowcount={rules.size} aria-colcount={rules.size} onClick={onClick} onKeyDown={onKeyDown} data-testid="raft-board">
      {Array.from({ length: rules.size }, (_, row) => (
        <div key={row} role="row" className="rt-row">
          {Array.from({ length: rules.size }, (_, col) => {
            const cell = row * rules.size + col;
            const tile = board[cell];
            const premium = rules.premiums[cell]!;
            const info = PREMIUM_INFO[premium];
            const order = landing.indexOf(cell);
            const owner = tile && tile.move === p.marked ? p.owners[tile.seat] : undefined;
            return (
              <button
                key={cell}
                type="button"
                role="gridcell"
                className="rt-cell"
                data-cell={cell}
                data-premium={tile ? undefined : premium}
                data-label={p.premiumLabels && !tile && premium !== 'none' ? 'true' : undefined}
                tabIndex={cell === MOORING_CELL ? 0 : -1}
                aria-label={cellLabel(state, cell, p.names)}
              >
                {!tile && premium !== 'none' && <Glyph premium={premium} />}
                {!tile && p.premiumLabels && premium !== 'none' && <span className="rt-times" aria-hidden="true">×{Math.max(info.letter, info.word)}</span>}
                {tile && (
                  <span
                    className={`rt-tile ${order < 0 ? '' : fresh?.mine ? 'rt-land' : 'rt-drop'}`}
                    data-blank={tile.blank ? 'true' : undefined}
                    data-pulse={tile.move === p.pulsing ? 'true' : undefined}
                    style={{ '--rt-delay': `${Math.max(0, order) * TIMING.settle}ms` } as CSSProperties}
                    aria-hidden="true"
                  >
                    <span className={swells.has(cell) ? 'rt-bob block' : 'block'}>
                      <LetterTile
                        letter={tile.letter} size="fill" index={cell} owner={owner ?? undefined}
                        value={p.showValues && !tile.blank ? tileValue(tile.letter, false, rules) : undefined}
                      />
                    </span>
                    {owner === null && <span className="rt-botbar" />}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
});

export function Glyph({ premium }: { premium: TileState['rules']['premiums'][number] }) {
  return <span className="rt-glyph" data-premium={premium} aria-hidden="true" style={{ position: 'relative' }} />;
}

/** Rings, streaks and washes of the premiums a fresh play has covered, in the order its tiles land. */
export const PremiumFx = memo(function PremiumFx({ entry }: { entry: HistoryEntry | null }) {
  if (!entry) return null;
  const landing = placedCells(entry);
  return (
    <div className="rt-layer" aria-hidden="true">
      {entry.premiumsHit.map(({ cell, premium }) => {
        const delay = { '--rt-delay': `${Math.max(0, landing.indexOf(cell)) * TIMING.settle + 160}ms` } as CSSProperties;
        const { word, letter } = PREMIUM_INFO[premium];
        if (letter > 1) {
          if (premium !== 'ripple') return null; // a swell bobs its own tile
          const place = { '--rt-x': `calc(${colOf(cell)} * (var(--cell) + 1px))`, '--rt-y': `calc(${rowOf(cell)} * (var(--cell) + 1px))` } as CSSProperties;
          return <span key={cell} className="rt-at rt-ring" style={{ ...delay, ...place }} />;
        }
        const swept = entry.words.find((w) => w.cells.includes(cell));
        if (!swept || word === 1) return null;
        const box = wordBox(swept.cells);
        const pitch = (n: number) => `calc(${n} * (var(--cell) + 1px))`;
        return (
          <span
            key={cell} className={premium === 'surge' ? 'rt-wash' : 'rt-streak'} data-down={box.rows > 1 ? 'true' : undefined}
            style={{ ...delay, left: pitch(box.col), top: pitch(box.row), width: pitch(box.cols), height: pitch(box.rows) }}
          />
        );
      })}
    </div>
  );
});

export interface DraftLayerProps {
  state: TileState;
  draft: Draft;
  names: readonly [string, string];
  showValues: boolean;
  wobble: boolean;
  gridRef: RefObject<HTMLDivElement | null>;
  targetRef: RefObject<HTMLSpanElement | null>;
}

/** My unplayed tiles, the typing cursor and the drop outline. Only looks: the cells below take the taps and the names. */
export function DraftLayer({ state, draft, names, showValues, wobble, gridRef, targetRef }: DraftLayerProps) {
  const { tiles, cursor } = draft;
  const named = useRef<number[]>([]);
  useEffect(() => {
    const cellOfGrid = (cell: number) => gridRef.current?.querySelector<HTMLElement>(`[data-cell="${cell}"]`);
    for (const cell of named.current) {
      const el = cellOfGrid(cell);
      el?.removeAttribute('data-own');
      el?.setAttribute('aria-label', cellLabel(state, cell, names));
    }
    for (const tile of tiles) {
      const el = cellOfGrid(tile.cell);
      el?.setAttribute('data-own', 'true');
      el?.setAttribute('aria-label', draftLabel(tile));
    }
    named.current = tiles.map((t) => t.cell);
  }, [tiles, state, names, gridRef]);
  return (
    <div className="rt-layer" aria-hidden="true">
      {cursor && (
        <span className="rt-at rt-cursor" style={{ transform: at(cursor.cell) }} data-testid="cursor" data-dir={cursor.dir}>
          {cursor.dir === 'across' ? <ArrowRight size="62%" strokeWidth={3} /> : <ArrowDown size="62%" strokeWidth={3} />}
        </span>
      )}
      <span ref={targetRef} className="rt-at rt-target" />
      {tiles.map((t) => (
        <span key={t.rackIndex} className="rt-at rt-mine" data-mine={t.cell} data-wobble={wobble ? 'true' : undefined} style={{ transform: at(t.cell) }}>
          <span key={t.cell} className="rt-tile" data-blank={t.blank ? 'true' : undefined}>
            <LetterTile letter={t.letter} size="fill" index={t.cell} value={showValues && !t.blank ? tileValue(t.letter, false, state.rules) : undefined} />
          </span>
        </span>
      ))}
    </div>
  );
}

/** The board's frame; `--cell` is the size of one square. */
export function BoardFrame({ cell, children }: { cell: number; children: ReactNode }) {
  const style = useMemo(() => ({ '--cell': `${cell}px` }) as CSSProperties, [cell]);
  return <div className="rt-frame" style={style}>{children}</div>;
}
