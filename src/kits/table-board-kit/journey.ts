// The ways pieces travel while one group of steps plays, measured from where each piece is really drawn. Pure.
// Stacks change under moving pieces: a hit checker leaves as its rival lands on it. So every spot is taken from the scene before
// the group or the scene after it, and stays put in between.
import { cellCenter, cellOf } from './geometry';
import type { Point } from './motion';
import { spotsOf } from './places';
import { applyAnim, type PlannedStep } from './scene';
import type { BoardAnim, CellId, Geometry, Token } from './types';

type Travel = Extract<BoardAnim, { t: 'move' | 'hop' | 'drop' }>;
export const isTravel = (a: BoardAnim): a is Travel => a.t === 'move' || a.t === 'hop' || a.t === 'drop';

export interface Journey {
  /** Where stacked pieces are drawn while the group plays. A travelling piece keeps its old spot until it sets off. */
  pins: ReadonlyMap<string, Point>;
  /** Pieces that make room, or close up, because a neighbour in their stack came or went. */
  shifts: ReadonlyMap<string, readonly [from: Point, to: Point]>;
  /** The stops of one move, from where the piece is drawn to where it comes to rest. Ask once per step, in order. */
  path(s: PlannedStep, a: Travel): Point[];
  /** Where a piece rests once the group is over. */
  rest(token: string | null): Point | undefined;
}

export function planJourney(g: Geometry, flip: boolean, group: readonly PlannedStep[]): Journey {
  const before = group[0]?.before ?? [];
  const last = group[group.length - 1];
  const after = last ? applyAnim(last.before, last.anim) : before;
  const old = spotsOf(g, before, flip);
  const next = spotsOf(g, after, flip);
  const cells = new Map(before.map((t) => [t.id, t.cell]));
  const ends = new Map(after.map((t) => [t.id, t.cell]));
  const travellers = new Set(group.flatMap(({ anim, problem }) => (isTravel(anim) && !problem ? [anim.token] : [])));

  const pins = new Map<string, Point>();
  const shifts = new Map<string, readonly [Point, Point]>();
  for (const { id, stack } of [...before, ...after]) {
    if (stack === undefined || pins.has(id)) continue;
    const from = old.get(id);
    const to = next.get(id);
    const spot = from && (travellers.has(id) || !to) ? from : to;
    if (!spot) continue;
    pins.set(id, spot);
    if (from && to && !travellers.has(id) && cells.get(id) === ends.get(id) && (from[0] !== to[0] || from[1] !== to[1])) shifts.set(id, [from, to]);
  }

  const drawn = new Map(old);
  /** The piece's spot if it stood on `cell`, on top of whatever is there. */
  const standing = (tokens: readonly Token[], a: Travel, cell: CellId): Point | undefined => spotsOf(g, applyAnim(tokens, { ...a, to: cell }), flip).get(a.token);
  const centre = (cell: CellId): Point | undefined => (cellOf(g, cell) ? cellCenter(g, cell, flip) : undefined);
  return {
    pins,
    shifts,
    rest: (token) => (token === null ? undefined : next.get(token)),
    path(s, a) {
      const own = s.before.find((t) => t.id === a.token)?.cell;
      const from = a.from !== undefined && a.from !== own ? centre(a.from) : (drawn.get(a.token) ?? centre(own ?? a.to));
      const via = (a.via ?? []).map((id) => (cellOf(g, id)?.shape === 'triangle' ? standing(s.before, a, id) : centre(id)));
      const to = ends.get(a.token) === a.to ? next.get(a.token) : standing(s.before, a, a.to);
      if (to) drawn.set(a.token, to);
      return [from, ...via, to].filter((p) => p !== undefined);
    },
  };
}
