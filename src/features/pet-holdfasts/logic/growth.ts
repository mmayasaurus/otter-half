// Growth from care entries (spec 4.3 to 4.5). Pure: no clock, no database. The stored stalk is a checkpoint; what
// the screen shows is always the fold of the cached care entries on top of it.
import type { CareEntry, CareItem, LocalDay, MemberId, ServerTime } from '@/kits/pet-cove-kit';
import { canopySpans } from './canopy';
import { PAW_WINDOW_MS, RING, SETTLE_MS } from './constants';
import type { GrowthEvent, HoldfastMode, OpenSession, Owed, Paid, Stage, StalkDoc, StalkView } from './types';

export function initialStalk(
  item: Pick<CareItem, 'id' | 'mode' | 'schedule'>, plantedBy: MemberId, plantedAt: ServerTime, plantedDay: LocalDay, templateId?: string,
): StalkDoc {
  const mode = item.mode as HoldfastMode;
  return {
    v: 1, itemId: item.id, mode, plantedBy, plantedAt, plantedDay, ...(templateId ? { templateId } : {}),
    goal: canopySpans(item.schedule, mode), spans: 0, lanterns: 0, fronds: 0,
    took: {}, through: {}, throughDay: plantedDay, recent: {}, lit: [], open: [],
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const days = (v: unknown): LocalDay[] => (Array.isArray(v) ? v.filter((d): d is string => typeof d === 'string') : []);

/** A stored document, or null when it is not a stalk (another document of the collection, or damaged). */
export function readStalk(data: unknown): StalkDoc | null {
  if (!isRecord(data) || typeof data.itemId !== 'string' || typeof data.plantedDay !== 'string' || !count(data.goal)) return null;
  if (data.mode !== 'parallel' && data.mode !== 'either' && data.mode !== 'side-by-side') return null;
  const d = data as unknown as StalkDoc;
  return {
    ...d,
    spans: count(d.spans), lanterns: count(d.lanterns), fronds: count(d.fronds),
    took: isRecord(d.took) ? d.took : {}, through: isRecord(d.through) ? d.through : {},
    throughDay: typeof d.throughDay === 'string' ? d.throughDay : d.plantedDay,
    recent: isRecord(d.recent) ? Object.fromEntries(Object.entries(d.recent).map(([m, v]) => [m, days(v)])) : {},
    lit: days(d.lit), ...(isRecord(d.paid) ? { paid: { ...d.paid, l: count(d.paid.l), f: count(d.paid.f) } } : {}), open: Array.isArray(d.open) ? d.open : [],
  };
}

export interface FoldInput {
  stalk: StalkDoc;
  /** any order, any item */
  entries: readonly CareEntry[];
  /** 1 or 2 ids */
  members: readonly MemberId[];
  /** fold only entries with at <= cutoff */
  cutoff: ServerTime;
  /** for the 24 h rule */
  now: ServerTime;
  /** later (spec 4.9): days a member rested and showed it */
  restDays?: Record<MemberId, ReadonlySet<LocalDay>>;
}

/** Never mutates its input, and returns the very same stalk when nothing changed. */
export function foldEntries(i: FoldInput): { stalk: StalkDoc; events: GrowthEvent[] } {
  const from = i.stalk;
  const tail = i.entries
    .filter((e) => e.refId === from.itemId && e.at <= i.cutoff && e.id > (from.through[e.by] ?? ''))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  const s: StalkDoc = { ...from, took: { ...from.took }, through: { ...from.through }, recent: { ...from.recent } };
  const events: GrowthEvent[] = [];
  const has = (m: MemberId | undefined, d: LocalDay): boolean => m !== undefined && (s.recent[m]?.includes(d) ?? false);
  const span = (e: CareEntry): void => {
    s.spans += 1;
    s.took[e.by] = true;
    events.push({ t: 'span', by: e.by, day: e.day, entryId: e.id });
  };
  const remember = (e: CareEntry): void => { s.recent[e.by] = [...(s.recent[e.by] ?? []), e.day].slice(-RING); };
  const lantern = (day: LocalDay, via: 'pair' | 'paw' | 'stood' | 'rest'): void => {
    s.lanterns += 1;
    s.lit = [...s.lit, day].slice(-RING);
    events.push({ t: 'lantern', n: s.lanterns, day, via });
  };

  for (const e of tail) {
    const other = i.members.find((m) => m !== e.by);
    s.through[e.by] = e.id;
    if (s.mode === 'parallel') {
      if (has(e.by, e.day)) continue;
      span(e);
      remember(e);
      if (s.lit.includes(e.day)) continue;
      if (has(other, e.day)) lantern(e.day, 'pair');
      else if (other !== undefined && i.restDays?.[other]?.has(e.day)) lantern(e.day, 'rest');
    } else if (s.mode === 'either') {
      if (has(e.by, e.day) || has(other, e.day)) continue;
      span(e);
      remember(e);
    } else if (e.together) {
      const session = e.confirms
        ? s.open.find((o) => o.entryId === e.confirms)
        // Both marked the same occasion without seeing each other: the later mark is the paw.
        : s.open.find((o) => o.by !== e.by && (o.day === e.day || e.at - o.at < PAW_WINDOW_MS));
      if (session) {
        s.open = s.open.filter((o) => o !== session);
        span(e);
        lantern(e.day, 'paw');
      } else if (e.confirms) {
        s.took[e.by] = true; // it already stood by itself; a late paw still counts as taking part
      } else {
        span(e);
        s.open = [...s.open, { entryId: e.id, by: e.by, at: e.at, day: e.day }];
      }
    }
  }

  // After 24 hours a mark stands by itself. Nobody is told, and nothing is lost.
  const stands = (o: OpenSession): boolean => o.at + PAW_WINDOW_MS <= i.now;
  const stood = s.open.filter(stands);
  if (stood.length) {
    s.open = s.open.filter((o) => !stands(o));
    for (const o of stood) {
      s.spans += 1;
      lantern(o.day, 'stood');
    }
  }
  if (s.canopyAt === undefined && s.spans >= s.goal) {
    s.canopyAt = i.now;
    events.push({ t: 'canopy' });
  }
  const fronds = Math.floor(Math.max(0, s.spans - s.goal) / s.goal);
  for (let n = s.fronds + 1; n <= fronds; n++) events.push({ t: 'frond', n });
  s.fronds = Math.max(s.fronds, fronds);

  if (tail.length === 0 && events.length === 0) return { stalk: from, events };
  if (tail.length > 0) {
    const last = new Map(i.entries.map((e) => [e.id, e.day]));
    const known = Object.entries(s.through).flatMap(([m, id]) => last.get(id) ?? s.recent[m]?.at(-1) ?? []);
    s.throughDay = known.length ? known.reduce((a, b) => (a < b ? a : b)) : s.plantedDay;
  }
  return { stalk: s, events };
}

export interface PassInput { entries: readonly CareEntry[]; members: readonly MemberId[]; now: ServerTime }

/** What the screen shows: every cached entry, settled or not. */
export const liveStalk = (stalk: StalkDoc, i: PassInput): StalkDoc => foldEntries({ ...i, stalk, cutoff: Number.POSITIVE_INFINITY }).stalk;

/**
 * One checkpoint pass (spec 4.4): entries that can no longer be undone become part of the stalk. The canopy and
 * the Twin Pearl are stamped at once from the live fold, so reaching them is never taken back by an undo.
 */
export function checkpoint(stalk: StalkDoc, i: PassInput): { stalk: StalkDoc; reached: boolean } {
  const settled = foldEntries({ ...i, stalk, cutoff: i.now - SETTLE_MS }).stalk;
  const live = liveStalk(settled, i);
  let next = settled;
  if (next.canopyAt === undefined && live.canopyAt !== undefined) next = { ...next, canopyAt: i.now };
  if (next.mode === 'parallel' && next.canopyAt !== undefined && next.pearlAt === undefined && i.members.length > 1 && i.members.every((m) => live.took[m])) {
    next = { ...next, pearlAt: i.now };
  }
  return { stalk: next, reached: stalk.canopyAt === undefined && next.canopyAt !== undefined };
}

/** What the stored stalk has earned and nobody has paid out yet, however long ago that was. */
export function owedEffects(s: Pick<StalkDoc, 'lanterns' | 'fronds' | 'canopyAt' | 'pearlAt' | 'paid'>): Owed[] {
  const paid = s.paid ?? { l: 0, f: 0 };
  const owed: Owed[] = [];
  for (let n = paid.l + 1; n <= s.lanterns; n++) owed.push({ t: 'lantern', n });
  if (s.canopyAt !== undefined && !paid.c) owed.push({ t: 'canopy' });
  for (let n = paid.f + 1; n <= s.fronds; n++) owed.push({ t: 'frond', n });
  if (s.pearlAt !== undefined && !paid.p) owed.push({ t: 'pearl' });
  return owed;
}
/** `paid` once those are granted. No field ever goes down, whichever phone writes last. */
export function paidAfter(paid: Paid | undefined, granted: readonly Owed[]): Paid {
  const next: Paid = { l: 0, f: 0, ...paid };
  for (const o of granted) {
    if (o.t === 'lantern') next.l = Math.max(next.l, o.n);
    else if (o.t === 'frond') next.f = Math.max(next.f, o.n);
    else if (o.t === 'canopy') next.c = true;
    else next.p = true;
  }
  return next;
}

export function stageOf(spans: number, fraction: number): Stage {
  if (fraction >= 1) return 'canopy';
  if (spans <= 0) return 'holdfast';
  return fraction < 0.25 ? 'sprout' : fraction < 0.6 ? 'frond' : 'tall';
}

/** `paired` false: alone on the Raft there is no Pearl to wait for. */
export function stalkView(live: StalkDoc, me: MemberId, paired = true): StalkView {
  const fraction = live.canopyAt !== undefined ? 1 : Math.min(1, live.spans / live.goal);
  return {
    spans: live.spans, goal: live.goal, lanterns: live.lanterns, fronds: live.fronds, fraction,
    heightPct: live.spans <= 0 && fraction < 1 ? 0.05 : 0.1 + 0.9 * fraction,
    stage: stageOf(live.spans, fraction),
    openByMe: live.open.some((o) => o.by === me),
    openByPartner: live.open.some((o) => o.by !== me),
    pearlWaiting: paired && live.mode === 'parallel' && live.canopyAt !== undefined && live.pearlAt === undefined && Object.keys(live.took).length < 2,
  };
}

export interface HistoryBead { day: LocalDay; state: 'lantern' | 'grew' | 'rest' | 'cord' }

/**
 * The last weeks, oldest first, straight from one holdfast's care entries: the stalk itself remembers only two
 * weeks. A day is a lantern, a day it grew, a rest day of mine, or bare cord; there is no fifth kind.
 */
export function historyBeads(
  entries: readonly CareEntry[], mode: HoldfastMode, members: readonly MemberId[], now: ServerTime, days: readonly LocalDay[], rest: ReadonlySet<LocalDay> = new Set(),
): HistoryBead[] {
  const counted = entries.filter((e) => mode !== 'side-by-side' || e.together).sort((a, b) => (a.id < b.id ? -1 : 1));
  const grew = new Set(counted.map((e) => e.day));
  const lit = new Set<LocalDay>();
  if (mode === 'parallel' && members.length > 1) {
    for (const d of grew) if (members.every((m) => counted.some((e) => e.by === m && e.day === d))) lit.add(d);
  } else if (mode === 'side-by-side') {
    let open: CareEntry[] = [];
    for (const e of counted) {
      const session = e.confirms ? open.find((o) => o.id === e.confirms) : open.find((o) => o.by !== e.by && (o.day === e.day || e.at - o.at < PAW_WINDOW_MS));
      if (session) {
        lit.add(session.day);
        open = open.filter((o) => o !== session);
      } else if (!e.confirms) open.push(e);
    }
    for (const o of open) if (o.at + PAW_WINDOW_MS <= now) lit.add(o.day);
  }
  return days.map((day) => ({ day, state: lit.has(day) ? 'lantern' : grew.has(day) ? 'grew' : rest.has(day) ? 'rest' : 'cord' }));
}
