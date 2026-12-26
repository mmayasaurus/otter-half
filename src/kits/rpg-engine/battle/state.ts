import type {
  Action, BattleEvent, BattleState, Behavior, ContentIndex, Id, LooseEndDef, Mod, RollPurpose, SnarlDef, Speed, StatusDef, Unit, WeatherDef,
} from '../types';
import { FOCUS_MAX, TETHER_MAX } from '../constants';
import { rollInt, rollKey } from '../rng';
import { arr, clamp, clone, int } from '../util';

/** A hero's sealed action after it was checked and paid for, waiting for its moment in the round. */
export interface Pending { uid: string; action: Action; speed: Speed; cost: number; was?: Id }

/** Everything one round (or one preview) works on. The state inside is always a private copy. */
export interface Ctx {
  s: BattleState;
  c: ContentIndex;
  seedKey: string;
  events: BattleEvent[];
  /** Rolls made so far this round, per actor and purpose: nobody's rolls shift anybody else's. */
  rolls: Record<string, number>;
  /** Previews fix the variance at 90 or 110 percent. */
  variance?: number;
  /** Telegraphs ignore cover, decoys and side-steps: they show what the move itself is worth. */
  plain?: true;
  /** When set, the units the latest choice of a target was tied between (previews have no seed to break ties with). */
  ties?: string[];
  pending: Pending[];
  /** What this round's Splice cost, for as long as it has not happened yet. */
  splice?: { cost: number; from?: { uid: string; key: string } };
  acted: string[];
  guarded: string[];
  aimed: Record<string, string[]>;
  lost: Record<string, Record<string, number>>;
}

export const SPEEDS: readonly Speed[] = ['swift', 'steady', 'slow'];
export const speedIndex = (s: Speed): number => Math.max(0, SPEEDS.indexOf(s));

/** A private copy with every counter clamped to its legal range. */
export function copyState(s: BattleState): BattleState {
  const out = clone(s);
  out.round = Math.max(1, int(out.round, 1));
  out.tether = clamp(int(out.tether), 0, TETHER_MAX);
  out.units = arr(out.units) as Unit[];
  out.knots = arr(out.knots) as BattleState['knots'];
  out.flags = arr(out.flags) as string[];
  for (const u of out.units) {
    u.maxHp = Math.max(1, int(u.maxHp, 1));
    u.hp = clamp(int(u.hp), 0, u.maxHp);
    u.focus = clamp(int(u.focus), 0, FOCUS_MAX);
    u.cover = Math.max(0, int(u.cover));
    u.marks = arr(u.marks) as Unit['marks'];
    u.statuses = arr(u.statuses) as Unit['statuses'];
    u.mem ??= {};
  }
  return out;
}

export function makeCtx(s: BattleState, c: ContentIndex, seedKey: string, o?: Partial<Ctx>): Ctx {
  return {
    s: copyState(s), c, seedKey, events: [], rolls: {}, pending: [], acted: [], guarded: [], aimed: {}, lost: {}, ...o,
  };
}

/** The next keyed roll of this purpose for this actor in this round. */
export function roll(ctx: Ctx, uid: string, purpose: RollPurpose, n: number): number {
  const slot = uid + '/' + purpose;
  const i = ctx.rolls[slot] ?? 0;
  ctx.rolls[slot] = i + 1;
  return rollInt(ctx.seedKey, rollKey('battle', ctx.s.encId, ctx.s.round, uid, purpose, i), n);
}

// ---- finding units --------------------------------------------------------------------------------------------

export const standing = (u: Unit | undefined): u is Unit =>
  u !== undefined && (u.side === 'hero' ? !u.frazzled && u.hp > 0 : !u.settled && !u.away);
export const unitOf = (s: BattleState, uid: string | undefined): Unit | undefined => s.units.find((u) => u.uid === uid);
export const heroes = (s: BattleState): Unit[] => s.units.filter((u) => u.side === 'hero');
export const foes = (s: BattleState): Unit[] => s.units.filter((u) => u.side === 'foe' && standing(u));
export const partnerOf = (s: BattleState, uid: string): Unit | undefined => heroes(s).find((u) => u.uid !== uid);
export const snarlOf = (s: BattleState): Unit | undefined => s.units.find((u) => u.kind === 'snarl');

/** First unit with the best score; unit order breaks ties. */
export function best(units: readonly Unit[], score: (u: Unit) => number): Unit | undefined {
  let top: Unit | undefined;
  for (const u of units) if (!top || score(u) > score(top)) top = u;
  return top;
}
export const leastTangled = (units: readonly Unit[]): Unit | undefined => best(units, (u) => -u.hp);
export const mostTangled = (units: readonly Unit[]): Unit | undefined => best(units, (u) => u.hp);

// ---- definitions ----------------------------------------------------------------------------------------------

export const looseEndOf = (c: ContentIndex, u: Unit): LooseEndDef | undefined =>
  u.kind === 'looseEnd' ? c.get<LooseEndDef>('looseEnd', u.defId) : undefined;
export const snarlDefOf = (c: ContentIndex, u: Unit | undefined): SnarlDef | undefined =>
  u?.kind === 'snarl' ? c.get<SnarlDef>('snarl', u.defId) : undefined;
export const behaves = (c: ContentIndex, u: Unit, b: Behavior): boolean => arr(looseEndOf(c, u)?.behaviors).includes(b);
export const statusDef = (c: ContentIndex, id: Id): StatusDef | undefined => c.get<StatusDef>('status', id);
export const weatherRules = (ctx: { s: BattleState; c: ContentIndex }): WeatherDef['rules'] =>
  ctx.s.weather === undefined ? [] : [...arr(ctx.c.get<WeatherDef>('weather', ctx.s.weather)?.rules)];

type NumericMod = keyof NonNullable<StatusDef['mods']>;
/** Adds up one percent modifier over all of a unit's statuses. */
export const statusSum = (c: ContentIndex, u: Unit, key: NumericMod): number =>
  u.statuses.reduce((n, st) => n + int(statusDef(c, st.id)?.mods?.[key]), 0);
export const withSpecial = (c: ContentIndex, u: Unit, special: NonNullable<StatusDef['special']>): Unit['statuses'][number] | undefined =>
  u.statuses.find((st) => statusDef(c, st.id)?.special === special);
export const hasStatus = (u: Unit, id: Id): boolean => u.statuses.some((st) => st.id === id);

// ---- mods -----------------------------------------------------------------------------------------------------

export type ModOf<K extends Mod['k']> = Extract<Mod, { k: K }>;
/** A unit's mods of one kind, each with its position in the list (the key its uses are counted under). */
export function modsOf<K extends Mod['k']>(u: Unit, k: K): { mod: ModOf<K>; i: number }[] {
  const out: { mod: ModOf<K>; i: number }[] = [];
  arr(u.mods).forEach((mod, i) => {
    if (mod?.k === k) out.push({ mod: mod as ModOf<K>, i });
  });
  return out;
}
export const spent = (u: Unit, key: string): number => u.mem.spent?.[key] ?? 0;
export const spend = (u: Unit, key: string, value: number): void => {
  (u.mem.spent ??= {})[key] = value;
};

/** Which of the two knot seats a hero sits in. */
export const seatOf = (s: BattleState, uid: string): 'a' | 'b' => (heroes(s).findIndex((u) => u.uid === uid) === 1 ? 'b' : 'a');
export const flagValue = (s: BattleState, prefix: string): string | undefined => {
  const f = s.flags.find((x) => x.startsWith(prefix));
  return f?.slice(prefix.length);
};
export const setFlag = (s: BattleState, flag: string): void => {
  if (!s.flags.includes(flag)) s.flags.push(flag);
};
export const dropFlag = (s: BattleState, prefix: string): void => {
  s.flags = s.flags.filter((x) => !x.startsWith(prefix));
};
export const pastSoftCap = (s: BattleState): boolean => s.round > s.softCap;
export const isReversed = (s: BattleState): boolean =>
  arr(s.rules).some((r) => r.k === 'reverseOrderEvery' && r.n >= 1 && s.round % r.n === 0);
