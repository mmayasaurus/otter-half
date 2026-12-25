// Growth from care entries (spec 4.3 to 4.5). Pure: no clock, no database. The stored stalk is a checkpoint; what
// the screen shows is always the fold of the cached care entries on top of it.
import type { CareEntry, CareItem, LocalDay, MemberId, ServerTime } from '@/kits/pet-cove-kit';
import { canopySpans } from './canopy';
import { PAW_WINDOW_MS, RING, SETTLE_MS } from './constants';
import type { GrowthEvent, HoldfastMode, OpenSession, Stage, StalkDoc, StalkView } from './types';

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
    lit: days(d.lit), open: Array.isArray(d.open) ? d.open : [],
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
        lantern(session.day, 'paw');
      } else if (!e.confirms) {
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
export function checkpoint(stalk: StalkDoc, i: PassInput): { stalk: StalkDoc; events: GrowthEvent[] } {
  const settled = foldEntries({ ...i, stalk, cutoff: i.now - SETTLE_MS });
  const live = liveStalk(settled.stalk, i);
  let next = settled.stalk;
  const events = [...settled.events];
  if (next.canopyAt === undefined && live.canopyAt !== undefined) {
    next = { ...next, canopyAt: i.now };
    events.push({ t: 'canopy' });
  }
  if (next.mode === 'parallel' && next.canopyAt !== undefined && next.pearlAt === undefined && i.members.length > 1 && i.members.every((m) => live.took[m])) {
    next = { ...next, pearlAt: i.now };
    events.push({ t: 'pearl' });
  }
  return { stalk: next, events };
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

/** Days the stalk grew and days a lantern lit, folded afresh from the entries of the history on screen. */
export function historyDays(stalk: StalkDoc, i: PassInput): { grew: Set<LocalDay>; lit: Set<LocalDay> } {
  const blank: StalkDoc = { ...stalk, spans: 0, lanterns: 0, fronds: 0, took: {}, through: {}, recent: {}, lit: [], open: [], canopyAt: 1 };
  const { events } = foldEntries({ ...i, stalk: blank, cutoff: Number.POSITIVE_INFINITY });
  const grew = new Set<LocalDay>();
  const lit = new Set<LocalDay>();
  for (const e of events) {
    if (e.t === 'span') grew.add(e.day);
    else if (e.t === 'lantern') lit.add(e.day);
  }
  return { grew, lit };
}
