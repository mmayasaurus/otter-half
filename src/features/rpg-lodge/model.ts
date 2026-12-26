// Every rule of the Ropewalk, as plain functions over documents. No React, no storage, no clock of its own.
import { rollInt, rollKey, shuffled, stream } from '@/kits/rpg-engine';
import type { FlagCond, Id, MemberId, StationDef } from '@/kits/rpg-engine';
import type { PlaqueDoc, StationId, StationView as StationState, TimerDoc } from '@/kits/rpg-save';

export const DAY_MS = 86_400_000;
export const HOUR_MS = 3_600_000;
export const MAX_LEVEL = 5;
export const SOLO_RELEASE_MS = DAY_MS;
export const utcDay = (at: number): number => Math.floor(at / DAY_MS);

// ---- stations -------------------------------------------------------------------------------------------------------

/** 'shells' or a material id. */
export type CostId = Id;
export type Part = Record<CostId, number>;
export interface CostRow { id: CostId; need: number; have: number; left: number }
export interface StationView {
  id: StationId; name: string; desc: string; level: number; gives: string;
  next?: { level: number; gives: string; rows: CostRow[]; pct: number; stuck: boolean };
}

/** Fixed order of the rows in a pile. */
const COST_ORDER: readonly CostId[] = ['shells', 'spare-line', 'tumbled-glass', 'weathered-plank', 'ember-salt'];
const WEIGHT: Record<CostId, number> = { 'shells': 1, 'spare-line': 10, 'tumbled-glass': 15, 'weathered-plank': 20, 'ember-salt': 60 };
const weightOf = (id: CostId): number => WEIGHT[id] ?? 10;
const rank = (id: CostId): number => (COST_ORDER.includes(id) ? COST_ORDER.indexOf(id) : COST_ORDER.length);
const whole = (n: number | undefined): number => (Number.isFinite(n) ? Math.max(0, Math.floor(n as number)) : 0);

export function costRows(cost: { shells: number; mats: Record<Id, number> } | undefined, progress: Record<Id, number>): CostRow[] {
  if (!cost) return [];
  return Object.entries({ shells: cost.shells, ...cost.mats })
    .filter(([, need]) => need > 0)
    .map(([id, need]) => ({ id, need, have: Math.min(need, whole(progress[id])), left: Math.max(0, need - whole(progress[id])) }))
    .sort((a, b) => rank(a.id) - rank(b.id) || (a.id < b.id ? -1 : 1));
}
export function pctOf(rows: readonly CostRow[]): number {
  const total = rows.reduce((n, r) => n + r.need * weightOf(r.id), 0);
  return total === 0 ? 100 : Math.floor((100 * rows.reduce((n, r) => n + r.have * weightOf(r.id), 0)) / total);
}

/** The most of each row this member can still put in. `mine` holds my materials and, as 'shells', the Shell balance. */
export const limitsOf = (rows: readonly CostRow[], mine: Part): Part =>
  Object.fromEntries(rows.map((r) => [r.id, Math.min(r.left, whole(mine[r.id]))]));
/** A draft held against what is possible now; rows that come to nothing are dropped. */
export const clampPart = (draft: Part, limits: Part): Part =>
  Object.fromEntries(Object.entries(draft).map(([id, n]) => [id, Math.min(whole(n), limits[id] ?? 0)] as const).filter(([, n]) => n > 0));
export const partTotal = (part: Part): number => Object.values(part).reduce((a, b) => a + b, 0);
export function splitPart(part: Part): { shells?: number; mats?: Record<Id, number> } {
  const { shells, ...mats } = part;
  return { ...(shells ? { shells } : {}), ...(Object.keys(mats).length ? { mats } : {}) };
}

export function stationView(def: StationDef, state: StationState | undefined, gives: (def: StationDef, level: number) => string): StationView {
  const level = Math.min(MAX_LEVEL, Math.max(1, state?.level ?? 1));
  const rows = level < MAX_LEVEL ? costRows(def.levels[level - 1], state?.progress ?? {}) : [];
  return {
    id: def.id as StationId, name: def.name, desc: def.desc, level, gives: gives(def, level),
    ...(rows.length ? { next: { level: level + 1, gives: gives(def, level + 1), rows, pct: pctOf(rows), stuck: rows.every((r) => r.left === 0) } } : {}),
  };
}

const FIXED_ORDER: readonly StationId[] = ['workbench', 'galley', 'chart-table', 'glasshouse', 'bunkroom', 'hearth'];
/** The pile nearest to done comes first, then the fixed order. */
export function stationOrder(views: readonly StationView[]): StationView[] {
  const fixed = [...views].sort((a, b) => FIXED_ORDER.indexOf(a.id) - FIXED_ORDER.indexOf(b.id));
  const lead = fixed.reduce<StationView | undefined>((best, v) => {
    const pct = v.next?.pct ?? 0;
    return pct > 0 && pct < 100 && pct > (best?.next?.pct ?? 0) ? v : best;
  }, undefined);
  return lead ? [lead, ...fixed.filter((v) => v !== lead)] : fixed;
}

// ---- plaques and the beam -------------------------------------------------------------------------------------------

export interface Notch { stationId: StationId; level: number; at: number; by: MemberId[]; items: Record<Id, number> }

export const itemsOf = (p: PlaqueDoc): Part => ({ ...(p.shells ? { shells: p.shells } : {}), ...p.mats });
export const byOf = (plaques: readonly PlaqueDoc[]): MemberId[] => [...new Set(plaques.map((p) => p.by))];
export const plaquesFor = (plaques: readonly PlaqueDoc[], stationId: StationId, level: number): PlaqueDoc[] =>
  plaques.filter((p) => p.stationId === stationId && p.towardLevel === level);

/** Every finished level, newest first. A level made only of what was left over has nobody's name on it. */
export function notches(plaques: readonly PlaqueDoc[], levels: Partial<Record<StationId, number>>): Notch[] {
  const out: Notch[] = [];
  for (const stationId of FIXED_ORDER) {
    let last = 0;
    for (let level = 2; level <= Math.min(MAX_LEVEL, levels[stationId] ?? 1); level++) {
      const mine = plaquesFor(plaques, stationId, level);
      const items: Record<Id, number> = {};
      for (const p of mine) for (const [id, n] of Object.entries(itemsOf(p))) items[id] = (items[id] ?? 0) + n;
      last = Math.max(last, ...mine.map((p) => p.at));
      out.push({ stationId, level, at: last, by: byOf(mine), items });
    }
  }
  return out.sort((a, b) => b.at - a.at || b.level - a.level || FIXED_ORDER.indexOf(a.stationId) - FIXED_ORDER.indexOf(b.stationId));
}

// ---- errands --------------------------------------------------------------------------------------------------------

export type Slot = 1 | 2;
export interface ErrandPayload { v: 1; errandId: Id; hours: 2 | 4 | 8; slot: Slot; level: number; bonusRolls: 0 | 1; to: 'each' }
export interface ErrandView {
  id: Id; name: string; desc?: string; hours: 2 | 4 | 8; rolls: number; rollsWave: number; docket: string[]; sendOffLines: string[];
}
export type ErrandRow =
  | { s: 'free'; ownerId: MemberId; slot: Slot; mine: boolean }
  | { s: 'out'; ownerId: MemberId; slot: Slot; mine: boolean; timerId: string; errandId: Id; backAt: number; waved: boolean }
  | { s: 'back'; ownerId: MemberId; slot: Slot; mine: boolean; timerId: string; errandId: Id };

export const waveBonus = (rolls: number): number => Math.max(1, Math.floor((rolls * 20) / 100));
export const slotsAt = (bunkroom: number): 1 | 2 => (bunkroom >= 4 ? 2 : 1);
export const bonusRollsAt = (bunkroom: number): 0 | 1 => (bunkroom >= 5 ? 1 : 0);
export const backAt = (t: Pick<TimerDoc, 'startedAt' | 'durationMs'>): number => t.startedAt + t.durationMs;

export function payloadOf(t: Pick<TimerDoc, 'payload'>): { errandId: Id; slot: Slot } {
  const p = (t.payload && typeof t.payload === 'object' ? t.payload : {}) as { errandId?: unknown; slot?: unknown };
  return { errandId: typeof p.errandId === 'string' ? p.errandId : '', slot: p.slot === 2 ? 2 : 1 };
}

/** The same inputs give the same id, so two devices of one member cannot fill one slot twice. */
export function errandId(memberId: MemberId, slot: Slot, at: number, timers: readonly Pick<TimerDoc, 'id'>[]): string {
  const prefix = `errand-${memberId}-${slot}-${utcDay(at)}-`;
  return prefix + timers.filter((t) => t.id.startsWith(prefix)).length;
}

/** The door: my rows first, then my partner's. Fray never has one. */
export function errandRows(i: { heroes: readonly MemberId[]; meId: MemberId; timers: readonly TimerDoc[]; bunkroom: number; at: number }): ErrandRow[] {
  const slots = slotsAt(i.bunkroom);
  const heroes = [...i.heroes].sort((a, b) => Number(b === i.meId) - Number(a === i.meId));
  return heroes.flatMap((ownerId) => ([1, 2] as const).flatMap((slot): ErrandRow[] => {
    const mine = ownerId === i.meId;
    const t = i.timers.find((x) => x.ownerId === ownerId && x.status === 'running' && payloadOf(x).slot === slot);
    if (!t) return slot <= slots ? [{ s: 'free', ownerId, slot, mine }] : [];
    const base = { ownerId, slot, mine, timerId: t.id, errandId: payloadOf(t).errandId };
    return [i.at >= backAt(t) ? { s: 'back', ...base } : { s: 'out', ...base, backAt: backAt(t), waved: Boolean(t.sendOff) }];
  }));
}

export const isBack = (t: TimerDoc, at: number): boolean => t.status === 'claimed' || at >= backAt(t);
/** Finished errands of either hero that I have not read, newest first. */
export const unreadDockets = (timers: readonly TimerDoc[], read: Readonly<Record<string, number>>, at: number): TimerDoc[] =>
  timers.filter((t) => isBack(t, at) && !(t.id in read)).sort((a, b) => backAt(b) - backAt(a) || (a.id < b.id ? 1 : -1));
/** The next moment at which something on the door changes by itself. */
export const nextBackAt = (timers: readonly TimerDoc[], at: number): number | undefined =>
  timers.filter((t) => t.status === 'running' && backAt(t) > at).map(backAt).sort((a, b) => a - b)[0];

export interface Docket { number: number; note: string; sendOff?: string }
/** Computed from the timer's id and the campaign seed, so both phones read the same paper. */
export function docketFor(
  timerId: string, waved: boolean, def: Pick<ErrandView, 'docket' | 'sendOffLines'> | undefined, seed: string, fallback: { note: string; sendOff: string },
): Docket {
  const pick = (lines: readonly string[] | undefined, n: number, other: string): string =>
    (lines?.length ? lines[rollInt(seed, rollKey('docket', timerId, 0, 'party', 'pick', n), lines.length)]! : other);
  return {
    number: 1000 + rollInt(seed, rollKey('docketno', timerId, 0, 'party', 'pick'), 9000),
    note: pick(def?.docket, 0, fallback.note),
    ...(waved ? { sendOff: pick(def?.sendOffLines, 1, fallback.sendOff) } : {}),
  };
}

// ---- lodgers --------------------------------------------------------------------------------------------------------

export interface Candidate { index: number; id: Id; name: string; blurb: string; art: Id; if?: FlagCond[] }
export interface PickList { chapterId: Id; options: Candidate[] }
export type Warmth = 0 | 1 | 2;
export interface Lodger { chapterId: Id; index: number; id: Id; name: string; blurb: string; art: Id; warmth: Warmth }
export type Flags = Readonly<Record<Id, Readonly<Record<string, number>>>>;

/** a, b: 1-based picks of the member whose id sorts first, and of the other. */
export function resolveBunk(a: number, b: number, seed: string, chapterId: Id): number {
  return a === b ? a : [a, b][rollInt(seed, rollKey('bunk', chapterId, 0, 'party', 'pick'), 2)]!;
}

export const warmthOf = (chapterId: Id, tied: readonly Id[], order: readonly Id[]): Warmth => {
  const at = order.indexOf(chapterId);
  return Math.min(2, tied.filter((id) => order.indexOf(id) > at).length) as Warmth;
};

/** Everyone who moved in, newest first. `order` is the chapters in story order. */
export function lodgersOf(lists: readonly PickList[], flags: Flags, tied: readonly Id[], order: readonly Id[]): Lodger[] {
  return [...lists].sort((a, b) => order.indexOf(b.chapterId) - order.indexOf(a.chapterId)).flatMap(({ chapterId, options }) => {
    const who = options.find((o) => o.index === flags[chapterId]?.bunk);
    return who ? [{ chapterId, index: who.index, id: who.id, name: who.name, blurb: who.blurb, art: who.art, warmth: warmthOf(chapterId, tied, order) }] : [];
  });
}

const holds = (c: FlagCond, own: Readonly<Record<string, number>>): boolean => {
  const n = own[c.flag];
  if (c.op === 'set') return n !== undefined;
  if (c.op === 'unset') return n === undefined;
  if (c.op === 'eq') return n === (c.n ?? 1);
  return c.op === 'gte' ? (n ?? 0) >= (c.n ?? 1) : (n ?? 0) < (c.n ?? 1);
};

/** The earliest tied chapter whose bunk is empty, with whoever may still move in. Indexes keep their place in the list. */
export function openPick(lists: readonly PickList[], flags: Flags, tied: readonly Id[], order: readonly Id[]): PickList | null {
  const here = new Set(lodgersOf(lists, flags, tied, order).map((l) => l.id));
  for (const chapterId of order) {
    const list = tied.includes(chapterId) ? lists.find((l) => l.chapterId === chapterId) : undefined;
    if (!list || flags[chapterId]?.bunk !== undefined) continue;
    const options = list.options.filter((o) => !here.has(o.id) && (o.if ?? []).every((c) => holds(c, flags[c.chapterId ?? chapterId] ?? {})));
    if (options.length) return { chapterId, options };
  }
  return null;
}

/** At most four in the scene: always the newest, the others by lot for the day. */
export function seated(lodgers: readonly Lodger[], seed: string, day: number): Lodger[] {
  const [newest, ...rest] = lodgers;
  return newest ? [newest, ...shuffled(stream(seed, `lodge-seats.${day}`), rest).slice(0, 3)] : [];
}

// ---- Marigold -------------------------------------------------------------------------------------------------------

export type Pool = 'bunk' | 'built' | 'docket' | 'both' | 'any';
export const poolFor = (i: { bunk: boolean; built: boolean; docket: boolean; both: boolean }): Pool =>
  (['bunk', 'built', 'docket', 'both'] as const).find((k) => i[k]) ?? 'any';
/** One line a day, and a different one on each phone. */
export const marigoldIndex = (seed: string, day: number, memberId: MemberId, size: number): number =>
  rollInt(seed, rollKey('marigold', String(day), 0, memberId, 'pick'), size);
