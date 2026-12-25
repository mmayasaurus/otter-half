// Collections: sides, open halves, duplicate protection, joining (spec 4.9 to 4.12). Pure.
import { HALF_OPEN_DAYS, DAY_MS } from './config';
import { fnv1a, seeded, shuffled } from './hash';
import type { Draw, ItemState, MemberId, SetDef, SetItem, SetState, SetView } from './types';

export type Side = 'left' | 'right';
export type ItemStates = (itemId: string) => ItemState | undefined;

export interface SetContext {
  me: MemberId;
  members: readonly MemberId[];
  now: number;
  items: ItemStates;
  set: SetState | undefined;
}

const sorted = (members: readonly MemberId[]): MemberId[] => [...members].sort();
const other = (side: Side): Side => (side === 'left' ? 'right' : 'left');

export const isHalves = (def: SetDef): boolean => def.items.some((item) => item.half !== undefined);

/** The side a member finds in this set. It flips from set to set, so nobody is always "left". */
export function sideOf(setId: string, member: MemberId, members: readonly MemberId[]): Side {
  const first: Side = fnv1a(setId) % 2 === 0 ? 'left' : 'right';
  return sorted(members)[0] === member ? first : other(first);
}

export function drawsOf(state: ItemState | undefined): [string, Draw][] {
  return Object.entries(state?.draws ?? {});
}
export const isFound = (state: ItemState | undefined): boolean => drawsOf(state).length > 0;
export const isKept = (item: SetItem, state: ItemState | undefined): boolean =>
  isFound(state) && (item.half === undefined || state?.placed !== undefined);

/** Two paws on one shell: the earliest draw keeps it, on both phones. */
export function winnerOf(state: ItemState | undefined): { drawId: string; draw: Draw } | undefined {
  let best: { drawId: string; draw: Draw } | undefined;
  for (const [drawId, draw] of drawsOf(state)) {
    if (!best || draw.at < best.draw.at || (draw.at === best.draw.at && drawId < best.drawId)) best = { drawId, draw };
  }
  return best;
}

/** My draws that lost and have not been turned into Shells yet. */
export function lostDraws(state: ItemState | undefined, me: MemberId): { drawId: string; draw: Draw }[] {
  const winner = winnerOf(state)?.drawId;
  return drawsOf(state)
    .filter(([drawId, draw]) => draw.by === me && drawId !== winner && !state?.comp?.[drawId])
    .map(([drawId, draw]) => ({ drawId, draw }));
}

/** May I find or buy this half although it is on the other side? */
export function isOpenHalf(def: SetDef, item: SetItem, ctx: SetContext): boolean {
  if (item.half === undefined || isFound(ctx.items(item.id))) return false;
  if (item.half === sideOf(def.id, ctx.me, ctx.members)) return false;
  const draws = def.items.flatMap((i) => drawsOf(ctx.items(i.id)).map(([, draw]) => draw));
  if (draws.length === 0) return false;
  const partner = ctx.members.find((id) => id !== ctx.me);
  if (partner === undefined) return true;
  const started = ctx.set?.startedAt ?? Math.min(...draws.map((d) => d.at));
  const anchor = Math.max(started, ...draws.filter((d) => d.by === partner).map((d) => d.at));
  return ctx.now - anchor >= HALF_OPEN_DAYS * DAY_MS;
}

/** Not found yet and findable by me: my own side (or whole items) first, open halves only after that. */
export function findable(def: SetDef, ctx: SetContext): SetItem[] {
  const missing = def.items.filter((item) => !isFound(ctx.items(item.id)));
  if (!isHalves(def) || ctx.members.length < 2) return missing;
  const side = sideOf(def.id, ctx.me, ctx.members);
  const own = missing.filter((item) => item.half === side);
  return own.length > 0 ? own : missing.filter((item) => isOpenHalf(def, item, ctx));
}

/** The two partners work through one shuffled order from opposite ends, so they rarely reach for the same item. */
export function pickMissing(def: SetDef, list: readonly SetItem[], ctx: SetContext, spaceId: string): SetItem | undefined {
  const ids = new Set(list.map((item) => item.id));
  const order = shuffled(def.items, fnv1a(spaceId + def.id)).filter((item) => ids.has(item.id));
  return sorted(ctx.members)[0] === ctx.me ? order[0] : order[order.length - 1];
}

/** The item a spare shows; nothing is stored for it. */
export function pickSpare(def: SetDef, drawId: string): SetItem {
  return def.items[Math.floor(seeded(fnv1a(drawId))() * def.items.length)]!;
}

export const drawIdFor = (setId: string, seed: string): string => `d${fnv1a(`${setId}|${seed}`).toString(36)}`;

export function twinOf(def: SetDef, item: SetItem): SetItem | undefined {
  return item.pair === undefined ? undefined : def.items.find((i) => i.pair === item.pair && i.id !== item.id);
}

/** Two found, unplaced halves of one pair. */
export function canJoin(def: SetDef, a: SetItem, b: SetItem, items: ItemStates): boolean {
  if (a.id === b.id || a.pair === undefined || a.pair !== b.pair || twinOf(def, a)?.id !== b.id) return false;
  return [a, b].every((item) => isFound(items(item.id)) && items(item.id)?.placed === undefined);
}

/** Pairs waiting side by side in the tide pool. */
export function joinablePairs(def: SetDef, items: ItemStates): [left: SetItem, right: SetItem][] {
  return def.items
    .filter((item) => item.half === 'left')
    .map((left) => [left, twinOf(def, left)] as const)
    .filter((pair): pair is readonly [SetItem, SetItem] => pair[1] !== undefined && canJoin(def, pair[0], pair[1], items))
    .map(([left, right]) => [left, right]);
}

export function setView(def: SetDef, ctx: SetContext): SetView {
  const have = def.items.filter((item) => isKept(item, ctx.items(item.id))).map((item) => item.id);
  const pool = def.items
    .filter((item) => item.half !== undefined && isFound(ctx.items(item.id)) && !isKept(item, ctx.items(item.id)))
    .map((item) => item.id);
  const completedAt = ctx.set?.completedAt;
  return {
    have,
    total: def.items.length,
    // A set never un-completes.
    complete: completedAt !== undefined || have.length === def.items.length,
    pool,
    open: def.items.filter((item) => isOpenHalf(def, item, ctx)).map((item) => item.id),
    def,
    ...(completedAt === undefined ? {} : { completedAt }),
  };
}

/** Has any set two winning draws by different members on one local day? */
export function sameDayFinds(def: SetDef, items: ItemStates, dayOf: (ms: number) => string): boolean {
  const byDay = new Map<string, MemberId>();
  for (const item of def.items) {
    const draw = winnerOf(items(item.id))?.draw;
    if (!draw) continue;
    const day = dayOf(draw.at);
    const before = byDay.get(day);
    if (before !== undefined && before !== draw.by) return true;
    byDay.set(day, draw.by);
  }
  return false;
}
