// The Wake: posting rules, wording, days and order (spec 4.11 to 4.13). Pure.
import { cap, dateLabel, fill, joinList } from '@/core/copy';
import { NOTIFY_CONFIG } from '../config';
import type {
  AdoptedMomentDoc, DayKey, FeedItem, FeedPost, MemberId, MomentExtraDoc, ReactionId, ShareLevel,
} from '../types';
import { dayKeyAt } from './time';

export const REACTION_IDS: readonly ReactionId[] = ['heart', 'laugh', 'wow', 'proud', 'hug'];

/** The section 11 activity item, read from its document. */
export interface ActivityItem {
  id: string;
  by: MemberId;
  feature: string;
  text: string;
  icon: string | null;
  link: string | null;
  together: boolean;
  at: number;
  key: string | null;
}

const str = (v: unknown): v is string => typeof v === 'string';
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Reads one `core.activity.<month>` document; null when it is not a usable item. */
export function readActivityItem(doc: { id: string; data: unknown }): ActivityItem | null {
  const d = doc.data as Record<string, unknown> | null;
  if (!d || typeof d !== 'object' || !str(d.text) || !str(d.by) || !num(d.at)) return null;
  return {
    id: doc.id, by: d.by, feature: str(d.feature) ? d.feature : '', text: d.text,
    icon: str(d.icon) ? d.icon : null, link: str(d.link) && d.link.startsWith('/') ? d.link : null,
    together: d.together === true, at: d.at, key: str(d.key) ? d.key : null,
  };
}

/** Reads one `meta-notify.moments` document; null when the shape or version is unknown. */
export function readMoment(data: unknown): MomentExtraDoc | AdoptedMomentDoc | null {
  const d = data as Partial<MomentExtraDoc & AdoptedMomentDoc> | null;
  if (!d || typeof d !== 'object' || d.v !== 1 || !str(d.id)) return null;
  if (d.adopted === true) return str(d.itemId) ? (d as AdoptedMomentDoc) : null;
  if (!str(d.key) || !str(d.line) || !str(d.kind) || !str(d.moduleId) || !str(d.bucket) || !num(d.at)) return null;
  return d as MomentExtraDoc;
}

export function isAdopted(d: MomentExtraDoc | AdoptedMomentDoc): d is AdoptedMomentDoc {
  return (d as AdoptedMomentDoc).adopted === true;
}

// ---- posting ---------------------------------------------------------------------------------------------------

/** Conflict and repair tools leave no trace in the Wake. */
export function isFeedSilent(p: Pick<FeedPost, 'kind' | 'moduleId'>): boolean {
  return NOTIFY_CONFIG.feedSilentModules.includes(p.moduleId)
    || NOTIFY_CONFIG.feedSilentKindPrefixes.some((prefix) => p.kind.startsWith(prefix));
}

/** What a share-gated post may say at this level; null means write nothing. */
export function applyShare(p: FeedPost, level: ShareLevel): FeedPost | null {
  if (!p.share) return p;
  if (level === 'full') return p;
  if (level !== 'summary' || !p.share.summaryLine) return null;
  const { lineMany: _many, link: _link, ...rest } = p;
  return { ...rest, line: p.share.summaryLine };
}

export interface DayCount { total: number; weight1ByModule: Record<string, number> }

/** How many moments the current Raft day already holds. */
export function countDay(items: readonly FeedItem[], bucketOf: (item: FeedItem) => DayKey, bucket: DayKey): DayCount {
  const out: DayCount = { total: 0, weight1ByModule: {} };
  for (const item of items) {
    if (bucketOf(item) !== bucket) continue;
    out.total += 1;
    if (item.weight === 1) out.weight1ByModule[item.moduleId] = (out.weight1ByModule[item.moduleId] ?? 0) + 1;
  }
  return out;
}

/** May a new small moment still land today? Weights 2 and 3 always do. */
export function fitsCaps(weight: 1 | 2 | 3, moduleId: string, day: DayCount): boolean {
  if (weight !== 1) return true;
  const { maxPerDay, maxWeight1PerModulePerDay } = NOTIFY_CONFIG.feed;
  return day.total < maxPerDay && (day.weight1ByModule[moduleId] ?? 0) < maxWeight1PerModulePerDay;
}

export interface MomentContext { me: MemberId; now: number; bucket: DayKey; id: string; key: string; source: string }

/** A new moment in full. */
export function buildMoment(p: FeedPost, ctx: MomentContext): MomentExtraDoc {
  const doc: MomentExtraDoc = {
    v: 1, id: ctx.id, key: ctx.key, by: ctx.me, kind: p.kind, moduleId: p.moduleId, line: p.line,
    weight: p.weight ?? 1, actorIds: {}, bucket: ctx.bucket, at: ctx.now, lastAt: ctx.now,
    sources: { [ctx.source]: 1 },
  };
  if (p.lineMany !== undefined) doc.lineMany = p.lineMany;
  if (p.icon !== undefined) doc.icon = p.icon;
  if (p.link !== undefined) doc.link = p.link;
  if (p.dedupeKey !== undefined) doc.dedupeKey = p.dedupeKey;
  if (p.share) doc.gated = true;
  if (p.actors === 'raft') doc.raft = true;
  else for (const id of p.actors) doc.actorIds[id] = 1;
  return doc;
}

export interface MergePlan {
  patch: Record<string, unknown>;
  /** The source list is full and this source is new: count it in `extra` instead. */
  overflow: boolean;
}

/** A later post with the same dedupe key on the same Raft day. The same source never counts twice. */
export function mergeMoment(cached: MomentExtraDoc, p: FeedPost, ctx: MomentContext): MergePlan {
  const known = cached.sources?.[ctx.source] === 1;
  const overflow = !known && Object.keys(cached.sources ?? {}).length >= NOTIFY_CONFIG.feed.maxSources;
  const patch: Record<string, unknown> = {
    kind: p.kind, moduleId: p.moduleId, line: p.line, lastAt: Math.max(ctx.now, cached.lastAt),
    weight: Math.max(cached.weight, p.weight ?? 1),
  };
  if (p.lineMany !== undefined) patch.lineMany = p.lineMany;
  if (p.icon !== undefined) patch.icon = p.icon;
  if (p.link !== undefined) patch.link = p.link;
  if (p.share) {
    patch.gated = true;
    // Shared in full this morning, as a summary since: the fuller wording and the link go too.
    patch.lineMany = p.lineMany ?? null;
    patch.link = p.link ?? null;
  }
  if (p.actors === 'raft') patch.raft = true;
  else patch.actorIds = Object.fromEntries(p.actors.map((id) => [id, 1]));
  if (!known && !overflow) patch.sources = { [ctx.source]: 1 };
  return { patch, overflow };
}

/**
 * The same moment as a section 11 predicate ("finished a round of Word Dive"), for screens that read
 * `useActivity`. A line that is not about its poster becomes a neutral one.
 */
export function predicateOf(
  p: Pick<FeedPost, 'line' | 'actors'>,
  me: { id: MemberId; name: string },
  partnerName: string | null = null,
): { text: string; together: boolean } {
  const both = p.actors === 'raft' || p.actors.length > 1;
  const mine = !both && p.actors[0] === me.id;
  const after = (start: string): string | null => {
    if (!p.line.startsWith(`${start} `)) return null;
    const rest = p.line.slice(start.length + 1).replace(/(?<!\.)\.$/, '');
    return rest === '' || rest.includes('{') ? null : rest;
  };
  const named = after('{actors}');
  if (named !== null && (both || mine)) return { text: named, together: both };
  // Some lines open with the words or names themselves.
  const pair = partnerName === null ? [] : [[me.name, partnerName], [partnerName, me.name]].map((names) => joinList(names));
  for (const start of ['We', ...pair]) {
    const rest = after(start);
    if (rest !== null) return { text: rest, together: true };
  }
  const solo = after(me.name);
  if (solo !== null) return { text: solo, together: false };
  return { text: 'left a ripple in the Wake', together: both };
}

// ---- reading -----------------------------------------------------------------------------------------------------

export interface MomentNames {
  nameOf(id: MemberId): string | null;
  /** 'We', for something the Raft did. */
  we: string;
  /** For a member who is no longer on the Raft. */
  someone: string;
}

export function displayLineOf(
  m: { line: string; lineMany?: string; count: number; actors: MemberId[] | 'raft' },
  names: MomentNames,
): string {
  const template = m.count > 1 && m.lineMany !== undefined ? m.lineMany : m.line;
  const who = m.actors === 'raft'
    ? names.we
    : joinList(m.actors.map((id) => names.nameOf(id) ?? names.someone).sort((a, b) => a.localeCompare(b)));
  const line = fill(template, { actors: who || names.we, n: m.count }).trim();
  // Lines are sentences, whoever wrote them.
  return /[.!?…]["'”’)]*$/.test(line) ? line : `${line}.`;
}

function cleanReactions(raw: unknown): Record<MemberId, ReactionId> {
  const out: Record<MemberId, ReactionId> = {};
  if (raw && typeof raw === 'object') {
    for (const [id, r] of Object.entries(raw)) {
      if (REACTION_IDS.includes(r as ReactionId)) out[id] = r as ReactionId;
    }
  }
  return out;
}

/** Joins the activity item with the kit's documents about it. A section 11 post becomes an ordinary small moment. */
export function hydrateMoment(
  item: ActivityItem,
  moment: MomentExtraDoc | undefined,
  adopted: AdoptedMomentDoc | undefined,
  names: MomentNames,
): FeedItem {
  if (!moment) {
    const actors: MemberId[] | 'raft' = item.together ? 'raft' : [item.by];
    const line = `{actors} ${item.text.replace(/[{}]/g, '')}`;
    return {
      id: item.id, kind: 'core.moment', moduleId: item.feature, line, actors, icon: item.icon ?? undefined,
      link: item.link ?? undefined, weight: 1, at: item.at, lastAt: item.at, count: 1,
      displayLine: displayLineOf({ line, count: 1, actors }, names),
      reactions: cleanReactions(adopted?.reactions),
    };
  }
  const actors: MemberId[] | 'raft' = moment.raft ? 'raft' : Object.keys(moment.actorIds ?? {});
  const count = Math.max(1, Object.keys(moment.sources ?? {}).length + (moment.extra ?? 0));
  return {
    id: item.id, kind: moment.kind, moduleId: moment.moduleId, line: moment.line, lineMany: moment.lineMany, actors,
    icon: moment.icon, link: moment.link, weight: moment.weight, dedupeKey: moment.dedupeKey,
    at: item.at, lastAt: Math.max(item.at, moment.lastAt ?? 0), count,
    displayLine: displayLineOf({ line: moment.line, lineMany: moment.lineMany, count, actors }, names),
    reactions: cleanReactions(moment.reactions), ...(moment.gated ? { gated: true as const } : {}),
  };
}

const latestFirst = (a: FeedItem, b: FeedItem): number => b.lastAt - a.lastAt || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0);

/** Order inside a day: at most three milestones first, then the latest. */
export function orderDay(items: readonly FeedItem[]): FeedItem[] {
  const sorted = [...items].sort(latestFirst);
  const pinned = sorted.filter((i) => i.weight === 3).slice(0, NOTIFY_CONFIG.feed.maxPinnedPerDay);
  const top = new Set(pinned);
  return [...pinned, ...sorted.filter((i) => !top.has(i))];
}

export interface FeedDay { day: DayKey; label: string; items: FeedItem[] }

/** "Today", "Yesterday", then a soft date. */
export function dayLabel(day: DayKey, today: DayKey): string {
  const noon = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, Number(today.slice(8, 10)), 12);
  return cap(dateLabel(day, 'soft', noon));
}

/** Groups by the viewer's own days, newest day first, each day in order. */
export function groupDays(items: readonly FeedItem[], tz: string, now: number): FeedDay[] {
  const today = dayKeyAt(now, tz);
  const byDay = new Map<DayKey, FeedItem[]>();
  for (const item of items) {
    const day = dayKeyAt(item.at, tz);
    const list = byDay.get(day);
    if (list) list.push(item);
    else byDay.set(day, [item]);
  }
  return [...byDay.keys()].sort().reverse().map((day) => ({ day, label: dayLabel(day, today), items: orderDay(byDay.get(day)!) }));
}
