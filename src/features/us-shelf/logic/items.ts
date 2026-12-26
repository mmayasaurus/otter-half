// The shelf itself: states, matching, twins, sorting and the small derived cards (spec 4.1–4.4, 4.8). Pure.
import { rng } from '@/core/gamekit';
import { comparePos, keyBetween, normalizeName } from '@/kits/us-plan-kit';
import type { ItemDoc, ItemState, Item, Kind, LocalDay, MemberId, Mood, Night, Outcome } from '../types';
import { KIND_IDS, MOOD_IDS } from '../copy';
import { pairIdOf } from '../refs';

const DAY_MS = 86_400_000;

// ── states ───────────────────────────────────────────────────────────────────────────────────────────────

/** Whose finish counts. Before pairing, "both" is just me. */
export const readers = (item: Pick<ItemDoc, 'who'>, members: readonly MemberId[]): MemberId[] =>
  item.who === 'both' ? [...members] : [item.who];

/** Done as soon as every reader says so, so two offline "just me so far"s meet at Done. */
export function effectiveState(item: Pick<ItemDoc, 'who' | 'state' | 'doneBy'>, members: readonly MemberId[]): ItemState {
  if (item.state === 'done') return 'done';
  const all = readers(item, members);
  return all.length > 0 && all.every((m) => item.doneBy?.[m]) ? 'done' : item.state;
}

export function finishedDay(item: Pick<ItemDoc, 'doneBy'>): LocalDay | undefined {
  return Object.values(item.doneBy ?? {}).filter(Boolean).sort().at(-1);
}
/** The day an item on Done is filed under. */
export const doneDay = (item: Item): LocalDay => (item.outcome === 'drifted' ? item.driftedDay : finishedDay(item)) ?? '';

export const drifted = (item: Pick<ItemDoc, 'outcome'>): boolean => item.outcome === 'drifted';
/** Someone whose verdict counts right now. */
export const mayRate = (item: Item, me: MemberId): boolean => !drifted(item) && item.doneBy?.[me] !== undefined;

/** Which finish this member is done with, as a patch (spec 4.1). */
export function finishPatch(item: Item, members: readonly MemberId[], by: MemberId, day: LocalDay, both: boolean): {
  outcome: Outcome; doneBy: Record<MemberId, LocalDay>; state?: 'done' | 'going';
} {
  const done = both ? readers(item, members) : [by];
  const doneBy = Object.fromEntries(done.map((m) => [m, day]));
  const all = readers(item, members).every((m) => doneBy[m] ?? item.doneBy?.[m]);
  // Seen already by one of us, straight from Want: then it is on the go until the other has seen it too.
  return { outcome: 'finished', doneBy, ...(all ? { state: 'done' as const } : item.state === 'want' ? { state: 'going' as const } : {}) };
}

/** Another time through: round + 1 as an absolute value, so two taps at once still make one (spec 4.4). */
export function againPatch(item: Item, top: string) {
  const day = doneDay(item);
  return {
    state: 'want' as const, round: item.round + 1, pos: top,
    outcome: null, doneBy: null, startedAt: null, driftedDay: null, keen: null,
    ...(day ? { past: { [String(item.round)]: { day, outcome: item.outcome ?? 'finished' } } } : {}),
  };
}

// ── adding ───────────────────────────────────────────────────────────────────────────────────────────────

/** What a title is compared by. Titles of symbols alone have no name to fold, so they stand for themselves. */
export const nameKey = (title: string): string => normalizeName(title) || title.trim().toLowerCase();
/** As typed so far: without folding the last word to its singular, which is wrong halfway through a word. */
const typedKey = (title: string): string => normalizeName(`${title} x`).slice(0, -1).trimEnd();

/** Rows already on the shelf while typing: titles that start this way, then those with a later word that does. */
export function matches(title: string, items: readonly Item[], limit = 4): Item[] {
  const queries = [...new Set([nameKey(title), typedKey(title)])].filter(Boolean);
  if (queries.length === 0) return [];
  const rank = (i: Item): number => {
    const names = [nameKey(i.title), typedKey(i.title)];
    if (names.some((n) => queries.some((q) => n.startsWith(q)))) return 0;
    return names.some((n) => queries.some((q) => n.includes(` ${q}`))) ? 1 : 2;
  };
  return items
    .map((i) => ({ i, r: rank(i) }))
    .filter((x) => x.r < 2)
    .sort((a, b) => a.r - b.r || b.i.createdAt - a.i.createdAt)
    .slice(0, limit)
    .map((x) => x.i);
}

export function exactMatch(title: string, kind: Kind, items: readonly Item[]): Item | undefined {
  const key = nameKey(title);
  return key ? items.find((i) => i.kind === kind && nameKey(i.title) === key) : undefined;
}

/** The lines of a paste that are new here, each once. */
export function newTitles(lines: readonly string[], kind: Kind, items: readonly Item[], limit = 50): string[] {
  const seen = new Set<string>();
  return lines
    .map((l) => l.trim().slice(0, 120))
    .filter((l) => {
      const key = nameKey(l);
      if (!key || seen.has(key) || exactMatch(l, kind, items)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, limit);
}

// ── order ────────────────────────────────────────────────────────────────────────────────────────────────

export type Sort = 'ours' | 'keen' | 'newest';
export const keenCount = (item: Item): number => Object.keys(item.keen ?? {}).length;

export function sortWant(items: readonly Item[], sort: Sort): Item[] {
  const list = [...items];
  if (sort === 'newest') return list.sort((a, b) => b.createdAt - a.createdAt || comparePos(a, b));
  if (sort === 'keen') return list.sort((a, b) => keenCount(b) - keenCount(a) || comparePos(a, b));
  return list.sort(comparePos);
}

/**
 * Where a moved row lands among ALL Want items (without itself, in shelf order) when some are filtered away:
 * directly before the next row in view, or directly after the last one.
 */
export function dropIndex(others: readonly { id: string }[], view: readonly string[], moved: string): number {
  const at = view.indexOf(moved);
  const next = view[at + 1];
  const before = view[at - 1];
  const index = (id: string | undefined): number => others.findIndex((o) => o.id === id);
  if (next !== undefined && index(next) >= 0) return index(next);
  if (before !== undefined && index(before) >= 0) return index(before) + 1;
  return others.length;
}

/** A key above everything on Want. */
export function topKey(want: readonly Item[]): string {
  return keyBetween(null, sortWant(want, 'ours')[0]?.pos ?? null);
}

// ── great minds ──────────────────────────────────────────────────────────────────────────────────────────

const twinnable = (i: Item): boolean => i.who === 'both' && i.state === 'want' && i.round === 1 && Object.keys(i.doneBy ?? {}).length === 0;

/** Pairs of the same shared thing, put up by two phones that could not see each other. Smaller id first. */
export function findTwins(items: readonly Item[]): [Item, Item][] {
  const groups = new Map<string, Item[]>();
  for (const i of items) {
    if (!twinnable(i)) continue;
    const key = `${i.kind}/${nameKey(i.title)}`;
    groups.set(key, [...(groups.get(key) ?? []), i]);
  }
  const out: [Item, Item][] = [];
  for (const group of groups.values()) {
    const sorted = group.sort((a, b) => (a.id < b.id ? -1 : 1));
    pairs: for (let a = 0; a < sorted.length; a++) {
      for (let b = a + 1; b < sorted.length; b++) {
        const [x, y] = [sorted[a] as Item, sorted[b] as Item];
        if (x.notTwin?.[y.id] || y.notTwin?.[x.id]) continue;
        out.push([x, y]);
        break pairs;
      }
    }
  }
  return out;
}

export interface FoldPlan {
  keep: string;
  drop: string;
  patch: { keen: Record<MemberId, number>; moods?: Partial<Record<Mood, true>>; from?: string; note?: string };
}
/** One item out of two, the same whichever phone works it out. Both of you added it, so both of you are keen. */
export function planFold(one: Item, two: Item): FoldPlan {
  const [keep, drop] = one.id < two.id ? [one, two] : [two, one];
  const keen: Record<MemberId, number> = {};
  for (const i of [keep, drop]) {
    for (const [m, at] of [...Object.entries(i.keen ?? {}), [i.by, i.createdAt] as const]) keen[m] = Math.min(keen[m] ?? Infinity, at);
  }
  const moods = { ...drop.moods, ...keep.moods };
  return {
    keep: keep.id,
    drop: drop.id,
    patch: {
      keen,
      ...(Object.keys(moods).length ? { moods } : {}),
      ...(!keep.from && drop.from ? { from: drop.from } : {}),
      ...(!keep.note && drop.note ? { note: drop.note } : {}),
    },
  };
}

// ── small derived things ─────────────────────────────────────────────────────────────────────────────────

/** Finished by both, counted once per title, in the fixed order of kinds. */
export function togetherCounts(items: readonly Item[], members: readonly MemberId[]): { kind: Kind; n: number }[] {
  if (members.length < 2) return [];
  const done = items.filter((i) => i.outcome === 'finished' && members.every((m) => i.doneBy?.[m]));
  return KIND_IDS.map((kind) => ({ kind, n: done.filter((i) => i.kind === kind).length })).filter((c) => c.n > 0);
}

/** One shared thing that has been up for a month or more and nobody has pawed lately. The same all week. */
export function backOfShelf(items: readonly Item[], c: { weekKey: string; spaceId: string; now: number; members: readonly MemberId[]; hushed: Record<string, string> }): Item | null {
  const old = items.filter((i) => i.who === 'both' && effectiveState(i, c.members) === 'want'
    && c.now - i.createdAt >= 30 * DAY_MS && !c.hushed[pairIdOf(i)]
    && !Object.values(i.keen ?? {}).some((at) => c.now - at < 30 * DAY_MS)).sort((a, b) => (a.id < b.id ? -1 : 1));
  return old.length ? rng(`${c.spaceId}:${c.weekKey}`).pick(old) : null;
}

/** What a sealed pair means for the Now card. */
export interface PairGlance { ready: 'open' | 'add-mine' | null }

export type Now =
  | { type: 'cards'; by: MemberId }
  | { type: 'open' | 'add-mine' | 'rec' | 'tonight' | 'how'; item: Item }
  | null;

export const HUSH_DAYS = 3;

/** At most one thing to say at the top of the shelf; the first that applies (spec 4.8). */
export function nowCard(c: {
  items: readonly Item[];
  me: MemberId;
  members: readonly MemberId[];
  night: Pick<Night, 'by' | 'pick' | 'pickedAt'> | null;
  cardsLeft: number;
  pairs: ReadonlyMap<string, PairGlance>;
  hushedRecs: readonly string[];
  hushed: Record<string, LocalDay>;
  today: LocalDay;
  dayOf(at: number): LocalDay;
  diff(a: LocalDay, b: LocalDay): number;
}): Now {
  const { items, me, members, night } = c;
  if (night && !night.pick && c.cardsLeft > 0) return { type: 'cards', by: night.by };
  const newest = [...items].sort((a, b) => (doneDay(b) < doneDay(a) ? -1 : doneDay(b) > doneDay(a) ? 1 : a.id < b.id ? -1 : 1));
  const glance = (i: Item): PairGlance['ready'] => (mayRate(i, me) ? c.pairs.get(pairIdOf(i))?.ready ?? null : null);
  for (const type of ['open', 'add-mine'] as const) {
    const item = newest.find((i) => glance(i) === type);
    if (item) return { type, item };
  }
  const rec = recommendations(items, me, c.hushedRecs)[0];
  if (rec) return { type: 'rec', item: rec };
  if (night?.pick && night.pickedAt !== undefined && c.dayOf(night.pickedAt) === c.today) {
    const item = items.find((i) => i.id === night.pick);
    if (item && effectiveState(item, members) === 'going' && !item.doneBy?.[me]) return { type: 'tonight', item };
  }
  const how = items
    .filter((i) => effectiveState(i, members) === 'going' && readers(i, members).includes(me) && !i.doneBy?.[me]
      && (i.kind === 'film' || i.kind === 'album' || (i.kind === 'game' && i.who === 'both'))
      && i.startedAt !== undefined && c.dayOf(i.startedAt) < c.today)
    .filter((i) => {
      const since = c.hushed[pairIdOf(i)];
      return !since || c.diff(c.today, since) >= HUSH_DAYS;
    })
    .sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0))[0];
  return how ? { type: 'how', item: how } : null;
}

/** What my partner thinks I'd like: neither answered with "not for me", nor already copied or shared. */
export function recommendations(items: readonly Item[], me: MemberId, hushed: readonly string[]): Item[] {
  const ids = new Set(items.map((i) => i.id));
  return items
    .filter((i) => i.rec && i.who !== 'both' && i.who !== me && !hushed.includes(i.id) && !ids.has(copyIdOf(i)))
    .sort((a, b) => (b.rec?.at ?? 0) - (a.rec?.at ?? 0));
}
export const copyIdOf = (item: { id: string }): string => `${item.id}-p`;

/** May I recommend it? Mine alone, and nothing like it with my partner already. */
export function canRecommend(item: Item, items: readonly Item[], me: MemberId, partner: MemberId | null): boolean {
  if (!partner || item.who !== me || item.rec) return false;
  return !items.some((i) => (i.who === partner || i.who === 'both') && i.id !== item.id && i.kind === item.kind && nameKey(i.title) === nameKey(item.title));
}

/** Keeps the newest entries of a map of days, so a setting never grows without end. */
export function pruneDays(map: Record<string, LocalDay>, max = 50): Record<string, LocalDay> {
  return Object.fromEntries(Object.entries(map).sort((a, b) => (a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : 0)).slice(0, max));
}

// ── reading documents ────────────────────────────────────────────────────────────────────────────────────

const isKind = (k: unknown): k is Kind => KIND_IDS.includes(k as Kind);
export const moodsOf = (item: Pick<ItemDoc, 'moods'>): Mood[] => MOOD_IDS.filter((m) => item.moods?.[m]);

/** A document without a title and a kind does not exist; anything else missing gets a harmless value. */
export function readItem(d: { id: string; data: ItemDoc; createdAt: number; createdBy: string; pending: boolean }): Item | null {
  const x: Partial<ItemDoc> | null = d.data;
  if (!x || typeof x.title !== 'string' || !isKind(x.kind)) return null;
  return {
    ...(x as ItemDoc),
    round: typeof x.round === 'number' && x.round >= 1 ? x.round : 1,
    state: x.state === 'going' || x.state === 'done' ? x.state : 'want',
    who: x.who ?? 'both', by: x.by ?? d.createdBy,
    id: d.id, createdAt: d.createdAt, createdBy: d.createdBy, pending: d.pending,
  };
}
