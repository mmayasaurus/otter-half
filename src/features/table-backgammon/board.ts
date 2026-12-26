// Where things are on the board kit's 28 cells, what stands there, and what one step looks like in motion. Pure.
// Every side counts its own points 1..24 from its own home; the bar is 25 and the shelf is 0.
import { animMs, applyAnim, cellCenter, pointsBoard, type BoardAnim, type CellId, type Mark, type Token } from '@/kits/table-board-kit';
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import { BAR, OFF, type Both, type Landed } from './moves';
import { longestWall, type BgState } from './rules';

export const POINTS = pointsBoard();

export const cellAt = (seat: Seat, own: number): CellId => (own === BAR ? 24 + seat : own === OFF ? 26 + seat : seat === 0 ? own - 1 : 24 - own);

/** The other way round. Null for the other side's bar and shelf. */
export function ownAt(seat: Seat, cell: CellId): number | null {
  if (cell < 24) return seat === 0 ? cell + 1 : 24 - cell;
  if (cell === 24 + seat) return BAR;
  return cell === 26 + seat ? OFF : null;
}

/** One token for each checker still in play. Borne-off ones are drawn by the shelves. */
export function tokensOf(pts: Both): Token[] {
  const out: Token[] = [];
  for (const side of [0, 1] as const) {
    for (let own = 1; own <= BAR; own++) {
      for (let n = 0; n < pts[side][own]!; n++) out.push({ id: `${side}:${own}:${n}`, cell: cellAt(side, own), side, stack: n });
    }
  }
  return out;
}

/** The outermost checker of a side on a cell. */
const topOf = (tokens: readonly Token[], cell: CellId, side: Seat): Token | undefined =>
  tokens.filter((t) => t.cell === cell && t.side === side).sort((a, b) => (b.stack ?? 0) - (a.stack ?? 0))[0];

export const BUMP_DELAY_MS = 180;
const RIPPLE_MS = 60;

export interface StepScene {
  anims: BoardAnim[];
  tokens: Token[];
  /** ms at 1× until the checker lands. */
  landsAt: number;
}

type Move = Pick<Landed, 'from' | 'to' | 'hit'>;

/** One step for the animator, and the pieces after it: ids stay what they were, so the next step can follow on. */
export function stepScene(tokens: readonly Token[], seat: Seat, step: Move, pitch = 1): StepScene {
  const to = cellAt(seat, step.to);
  const them = otherSeat(seat);
  const mover = topOf(tokens, cellAt(seat, step.from), seat);
  if (!mover) return { anims: [], tokens: [...tokens], landsAt: 0 };
  const glide: BoardAnim = { t: 'move', token: mover.id, to, sfx: { pitch } };
  const anims: BoardAnim[] = [glide];
  if (step.hit) {
    const bumped = topOf(tokens, to, them);
    if (bumped) anims.push({ t: 'move', token: bumped.id, to: cellAt(them, BAR), with: true, delay: BUMP_DELAY_MS, sfx: false });
  }
  if (step.to === OFF) anims.push({ t: 'remove', token: mover.id, cell: to, sfx: false });
  return { anims, tokens: anims.reduce<Token[]>((all, a) => applyAnim(all, a), [...tokens]), landsAt: animMs(tokens, [glide], POINTS, 1, false) };
}

/** The same step backwards. A checker that had left the board simply reappears. */
export function backScene(tokens: readonly Token[], seat: Seat, step: Move): BoardAnim[] {
  const at = cellAt(seat, step.to);
  const them = otherSeat(seat);
  const mover = step.to === OFF ? undefined : topOf(tokens, at, seat);
  if (!mover) return [];
  const bumped = step.hit ? topOf(tokens, cellAt(them, BAR), them) : undefined;
  return [
    { t: 'move', token: mover.id, to: cellAt(seat, step.from), sfx: { pitch: 0.9 } },
    ...(bumped ? [{ t: 'move' as const, token: bumped.id, to: at, with: true, sfx: false as const }] : []),
  ];
}

/** Points this step turned into a wall of six or more, rear to front; empty when it did not. */
export function newWall(before: Both, after: Both, seat: Seat): number[] {
  if (longestWall(after[seat]) < 6 || longestWall(before[seat]) >= 6) return [];
  let run: number[] = [];
  for (let own = 24; own >= 0; own--) {
    if (own > 0 && after[seat][own]! >= 2) run.push(own);
    else if (run.length >= 6) return run;
    else run = [];
  }
  return run;
}

/** A second checker has just made this point safe. */
export const madePoint = (after: Both, seat: Seat, to: number): boolean => to !== OFF && after[seat][to] === 2;

const beat = (t: Token, delay: number): BoardAnim => ({ t: 'pulse', token: t.id, cell: t.cell, with: true, delay });
export const pairBeats = (tokens: readonly Token[], cell: CellId, delay: number): BoardAnim[] => tokens.filter((t) => t.cell === cell).map((t) => beat(t, delay));
export const wallBeats = (tokens: readonly Token[], seat: Seat, wall: readonly number[], delay: number): BoardAnim[] =>
  wall.flatMap((own, i) => pairBeats(tokens, cellAt(seat, own), delay + RIPPLE_MS * i));

/** Where the checkers of the last play set off, and where they are now, if they are still there. */
export function lastMarks(last: BgState['last'], pts: Both): Mark[] {
  if (!last) return [];
  const { seat, steps } = last;
  const starts: number[] = [];
  const ends: number[] = [];
  for (const { from, to } of steps) {
    const carried = ends.indexOf(from);
    if (carried >= 0) ends.splice(carried, 1);
    else starts.push(from);
    ends.push(to);
  }
  return [
    ...[...new Set(starts)].filter((own) => own !== BAR && !ends.includes(own)).map((own): Mark => ({ cell: cellAt(seat, own), kind: 'last-from' })),
    ...[...new Set(ends)].filter((own) => own !== OFF && pts[seat][own]! > 0).map((own): Mark => ({ cell: cellAt(seat, own), kind: 'last-to' })),
  ];
}

const TALL = 5;

/** Middle of the outermost checker on a cell holding `n`, as drawn. The kit stacks them this way (its README, "points"). */
export function topSpot(cell: CellId, n: number, flip: boolean): [x: number, y: number] {
  const [x, y] = cellCenter(POINTS, cell, flip);
  if (cell >= 24) return [x, y];
  const out = 200 - Math.min(TALL - 1, Math.max(0, n - 1)) * 92;
  return [x, y + (y > POINTS.height / 2 ? out : -out)];
}

/** The open spot just beyond a stack, for the dot that says "this one can move". */
export function dotSpot(cell: CellId, n: number, flip: boolean): [x: number, y: number] {
  const [x, y] = cellCenter(POINTS, cell, flip);
  const inward = y > POINTS.height / 2 ? -1 : 1;
  if (cell >= 24) return [x, y - inward * 72];
  return [x, y + inward * (n < TALL ? 92 * n - 200 : 268)];
}
