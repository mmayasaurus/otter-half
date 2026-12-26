// What the live board and the four rules pictures share: the geometry, the counts, the band and the chips.
import type { ReactElement, ReactNode } from 'react';
import { motion } from 'motion/react';
import { cellCenter, pitBoard, useBoardLook } from '@/kits/table-board-kit';
import type { Mark, Token } from '@/kits/table-board-kit';
import type { Seat } from '@/kits/table-core-kit';
import { VIEW } from './content';
import type { Landing } from './content';
import { opposite } from './rules';
import type { Preview } from './rules';

/** Pit ids are the engine's indexes. */
export const PITS = pitBoard(6);

/** One heap per pit, empty ones too, so the numerals always stand. */
export const heaps = (pits: readonly number[]): Token[] =>
  pits.map((count, i) => ({ id: `pit${i}`, cell: i, side: 'neutral', kind: 'pebbles', count }));

const GHOST: Partial<Token> = { side: 'neutral', kind: 'pebbles', count: 1 };

/** The house a sowing starts from, where its last pebble lands, and what it would scoop. */
export function landingMarks(p: Preview, mover: Seat): Mark[] {
  const marks: Mark[] = [{ cell: p.from, kind: 'selected' }, { cell: p.to, kind: 'ghost', side: mover, token: GHOST }];
  if (p.scoop > 0) marks.push({ cell: p.to, kind: 'capture' });
  if (p.scoop > 1) marks.push({ cell: opposite(p.to), kind: 'capture' });
  return marks;
}

/** My row and my store, softly lit. The band never turns: my side is always at the bottom and on the right. */
export function MyBand(): ReactElement {
  const { theme } = useBoardLook();
  return <path d={`M72 ${PITS.height / 2}H672V0H${PITS.width}V${PITS.height}H72Z`} fill={theme.mark} opacity={0.08} />;
}

/** Lit rims for the houses a learner may sow. The kit's own dot sits in the middle of the heap and looks like one more pebble. */
export function Rims({ cells, flip }: { cells: readonly number[]; flip: boolean }): ReactElement {
  const { theme } = useBoardLook();
  return (
    <g fill="none" stroke={theme.wellMark} strokeWidth={5}>
      {cells.map((id) => {
        const [cx, cy] = cellCenter(PITS, id, flip);
        return <ellipse key={id} cx={cx} cy={cy} rx={46} ry={82} data-rim={id} />;
      })}
    </g>
  );
}

const EDGE = 0.1;
/** Units between the centre of a pit and its chip, so the ghost pebble under it stays in sight. */
const ABOVE = 78;

/** A small label over a pit. Labels over a store lean inwards, so they never hang off the board. */
export function Chip({ cell, flip, children }: { cell: number; flip: boolean; children: ReactNode }): ReactElement {
  const [cx, cy] = cellCenter(PITS, cell, flip);
  const x = cx / PITS.width;
  const y = (cy - ABOVE) / PITS.height;
  const side = x < EDGE ? { left: 0 } : x > 1 - EDGE ? { right: 0 } : { left: `${x * 100}%`, translate: '-50% 0' };
  return (
    <span className="absolute" style={{ top: `${y * 100}%`, ...side }}>
      <motion.span
        data-chip initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.12 }}
        className="block -translate-y-1/2 rounded-pill bg-primary px-2 py-0.5 font-display text-sm leading-tight font-bold whitespace-nowrap text-primary-ink shadow-card"
      >
        {children}
      </motion.span>
    </span>
  );
}

/** What the chip over the landing pit says, if anything. */
export function chipFor(p: Landing): string | null {
  if (p.ends) return VIEW.ends;
  if (p.again) return VIEW.again;
  return p.scoop > 0 ? VIEW.scoop(p.scoop) : null;
}
