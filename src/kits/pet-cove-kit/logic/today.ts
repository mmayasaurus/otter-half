// Which rows Today shows, and in what order (spec 4.10). Pure.
import type { CareEntry, CareItem, LocalDay, MemberId, ServerTime, TodayRow } from '../types';
import { COVE } from '../constants';
import { countedDay, entriesFor, isDue, targetOf } from './due';

export interface TodayInput {
  items: readonly CareItem[];
  /** mine, plus my partner's 'full' entries, covering at least the last month */
  entries: readonly CareEntry[];
  me: MemberId;
  day: LocalDay;
  at: ServerTime;
  part: 'morning' | 'afternoon' | 'evening';
  resting: boolean;
}

const PARTS = ['morning', 'afternoon', 'evening'] as const;

/** The partner's side-by-side mark I can still add a paw to, if any. */
export function pawFor(item: CareItem, entries: readonly CareEntry[], me: MemberId, day: LocalDay, at: ServerTime): CareEntry | undefined {
  if (item.mode !== 'side-by-side') return undefined;
  const own = entriesFor(item, entries);
  if (own.some((e) => e.by === me && countedDay(e) === day)) return undefined;
  const confirmed = new Set(own.filter((e) => e.by === me).map((e) => e.confirms));
  return own
    .filter((e) => e.by !== me && e.together && !e.confirms && at - e.at < COVE.pawWindowMs && !confirmed.has(e.id))
    .sort((a, b) => b.at - a.at)[0];
}

/** Sort key: now, then later today, then earlier parts, then "any". */
function partRank(item: CareItem, now: TodayInput['part']): number {
  const part = item.schedule.part;
  if (!part || part === 'any') return 9;
  const gap = PARTS.indexOf(part) - PARTS.indexOf(now);
  return gap >= 0 ? gap : 5 + gap;
}

export function todayRows(i: TodayInput): TodayRow[] {
  const rows: TodayRow[] = [];
  for (const item of i.items) {
    const raft = item.owner === 'raft';
    if (item.archivedAt || !(raft ? (item.acceptedBy ?? []).includes(i.me) : item.owner === i.me)) continue;
    const both = item.mode === 'either' || item.mode === 'side-by-side';
    const all = entriesFor(item, i.entries);
    const counting = both ? all : all.filter((e) => e.by === i.me);
    const today = counting.filter((e) => countedDay(e) === i.day);
    const paw = pawFor(item, i.entries, i.me, i.day, i.at);
    const due = paw !== undefined || isDue(item, i.day, counting, { viewer: i.me });
    const target = targetOf(item, i.me);
    if (!due && today.length === 0 && item.schedule.kind !== 'anytime') continue;
    const theirs = all.find((e) => e.by !== i.me && countedDay(e) === i.day);
    const complete = !due && today.length > 0 && item.schedule.kind !== 'anytime';
    rows.push({
      item, done: today.length, target, lane: raft ? 'us' : 'me', due,
      ...(theirs && (item.mode === 'parallel' || item.mode === 'either') ? { partnerDone: true as const } : {}),
      ...(item.mode === 'either' && complete ? { doneBy: today[today.length - 1].by } : {}),
      ...(paw ? { awaitingMyPaw: { entryId: paw.id } } : {}),
    });
  }
  const shelf = (r: TodayRow): number => (r.due ? 0 : r.item.schedule.kind === 'anytime' ? 1 : 2);
  // A one-off set aside for the day by an evening ritual ("one thing for tomorrow") leads the list.
  const lead = (r: TodayRow): number => (r.due && r.item.schedule.kind === 'once' && r.item.module === 'pet-rituals' ? 0 : 1);
  rows.sort((a, b) =>
    shelf(a) - shelf(b) || lead(a) - lead(b)
    || (shelf(a) === 0 ? partRank(a.item, i.part) - partRank(b.item, i.part) : 0)
    || a.item.createdAt - b.item.createdAt || (a.item.id < b.item.id ? -1 : 1));
  return i.resting ? rows.filter((r) => r.done > 0) : rows;
}

/** The activity behind an item, told which item it is for and where to come back to. */
export function launchWith(launch: string, itemId: string, from: string): string {
  const [path, query = ''] = launch.split('?');
  const params = new URLSearchParams(query);
  params.set('item', itemId);
  params.set('from', from);
  return `${path}?${params.toString()}`;
}

/**
 * The order to keep showing while the list is being used: what is on screen stays where it is, and what is new takes
 * its place behind the row it belongs after.
 */
export function steadyOrder(shown: readonly string[], natural: readonly string[]): string[] {
  const here = new Set(natural);
  const out = shown.filter((id) => here.has(id));
  const placed = new Set(out);
  natural.forEach((id, i) => {
    if (placed.has(id)) return;
    out.splice(i === 0 ? 0 : out.indexOf(natural[i - 1]) + 1, 0, id);
    placed.add(id);
  });
  return out;
}
