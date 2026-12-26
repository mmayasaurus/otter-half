// What a bottle is and which list it belongs in (spec 4.1 to 4.4, 4.9). Pure.
import { fill, pick } from '@/core/copy';
import { NOTIFY_CONFIG } from '../config';
import { SEALED_LINES } from '../nudgeStrings';
import type {
  MemberId, Notice, NoticeClass, NoticeExtraDoc, NoticeInput, NoticeMark, NotifyPrefs, NotifyStateDoc,
} from '../types';

const DAY = 86_400_000;
/** An inbox item this much newer than the kit's document was replaced through section 11, so the document is stale. */
const EXTRA_SLACK_MS = 10_000;

export type ServiceKind = 'turn' | 'nudge' | 'gift' | 'info';

/** The section 11 inbox item, read from its document. */
export interface InboxItem {
  id: string;
  to: MemberId;
  from: MemberId;
  feature: string;
  kind: ServiceKind;
  title: string;
  body: string | null;
  link: string;
  key: string | null;
  at: number;
  readAt: number | null;
  /** My write of it has not reached the server yet. */
  pending: boolean;
}

interface RawDoc { id: string; data: unknown; pending: boolean }

const str = (v: unknown): v is string => typeof v === 'string';
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const KINDS: readonly unknown[] = ['turn', 'nudge', 'gift', 'info'];

/** Reads one `core.inbox` document; null when it is not a usable item. */
export function readInboxItem(doc: RawDoc): InboxItem | null {
  const d = doc.data as Record<string, unknown> | null;
  if (!d || typeof d !== 'object' || !str(d.to) || !str(d.title) || !num(d.at)) return null;
  const feature = str(d.feature) ? d.feature : '';
  return {
    id: doc.id,
    to: d.to,
    from: str(d.from) ? d.from : d.to,
    feature,
    kind: KINDS.includes(d.kind) ? (d.kind as ServiceKind) : 'info',
    title: d.title,
    body: str(d.body) && d.body !== '' ? d.body : null,
    link: str(d.link) && d.link.startsWith('/') ? d.link : feature ? `/f/${feature}` : '/inbox',
    key: str(d.key) ? d.key : null,
    at: d.at,
    readAt: num(d.readAt) ? d.readAt : null,
    pending: doc.pending,
  };
}

/** Reads one `meta-notify.notices` document; null when the shape or version is unknown. */
export function readExtra(data: unknown): NoticeExtraDoc | null {
  const d = data as Partial<NoticeExtraDoc> | null;
  if (!d || typeof d !== 'object' || d.v !== 1 || !str(d.id) || !str(d.to) || !str(d.key) || !num(d.at)) return null;
  if (d.adopted) return d as NoticeExtraDoc;
  if (!str(d.from) || !str(d.cls) || !str(d.kind) || !str(d.moduleId) || !num(d.count) || !num(d.firstAt)) return null;
  return d as NoticeExtraDoc;
}

/** Does the kit's document describe this very send of the item (and not one that section 11 has since replaced)? */
export function extraApplies(item: InboxItem, extra: NoticeExtraDoc | undefined): extra is NoticeExtraDoc {
  if (!extra || extra.to !== item.to) return false;
  if (extra.adopted) return extra.at === item.at;
  return extra.key === item.key && item.at <= extra.at + EXTRA_SLACK_MS;
}

export function defaultSealed(kind: string): boolean {
  return NOTIFY_CONFIG.sealedKindPrefixes.some((prefix) => kind.startsWith(prefix));
}

const KIND_OF: Record<ServiceKind, string> = { turn: 'core.turn', nudge: 'core.nudge', gift: 'gift.core', info: 'core.info' };

function classOf(item: InboxItem): NoticeClass {
  if (item.kind === 'turn') return 'turn';
  return item.from === item.to ? 'app' : 'partner';
}

/** Joins the inbox item with the kit's document. An item sent through section 11 gets sensible defaults. */
export function hydrate(item: InboxItem, extra: NoticeExtraDoc | undefined): Notice {
  const applies = extraApplies(item, extra);
  const resolvedAt = applies ? extra.resolvedAt : undefined;
  if (!applies || extra.adopted) {
    const kind = KIND_OF[item.kind];
    const cls = classOf(item);
    return {
      id: item.id, to: item.to, from: item.from, cls, kind, moduleId: item.feature,
      title: item.title, displayTitle: item.title, body: item.body ?? undefined, bodyIsUserText: true, link: item.link,
      tag: item.key ?? undefined,
      actionable: cls !== 'app' && (item.kind === 'turn' || (item.kind === 'gift' && item.readAt === null)),
      sealed: defaultSealed(kind), count: 1, at: item.at, firstAt: item.at, resolvedAt,
      readAt: item.readAt ?? undefined,
    };
  }
  const title = extra.title ?? item.title;
  return {
    id: item.id, to: item.to, from: item.from, cls: extra.cls, kind: extra.kind, moduleId: extra.moduleId,
    title, titleMany: extra.titleMany, displayTitle: displayTitleOf(title, extra.titleMany, extra.count),
    body: extra.body ?? item.body ?? undefined, bodyIsUserText: extra.bodyIsUserText, link: item.link,
    tag: extra.tag, icon: extra.icon, actionable: extra.actionable, sealed: extra.sealed,
    count: extra.count, at: item.at, firstAt: extra.firstAt, resolvedAt,
    readAt: item.readAt ?? undefined,
  };
}

export function displayTitleOf(title: string, titleMany: string | undefined, count: number): string {
  return count > 1 && titleMany !== undefined ? fill(titleMany, { n: count }) : title;
}

/** The item a send continues: same recipient and key, still in the inbox. */
export interface PreviousSend { item: InboxItem; extra: NoticeExtraDoc | undefined }

export interface BuildContext { me: MemberId; to: MemberId; key: string; id: string; now: number }

/**
 * The kit's document for one send. A repeat before the item is resolved continues its run (count + 1, same
 * `firstAt`); after a resolve, or once the item has left the inbox, a new run starts at 1.
 */
export function buildNoticeDoc(prev: PreviousSend | null, input: NoticeInput, ctx: BuildContext): NoticeExtraDoc {
  const before = prev ? hydrate(prev.item, prev.extra) : null;
  const continuing = before !== null && before.resolvedAt === undefined;
  const count = continuing ? before.count + 1 : 1;
  const actionable = input.cls === 'app' ? false : (input.actionable ?? false);
  const sealed = input.sealed ?? defaultSealed(input.kind);
  const doc: NoticeExtraDoc = {
    v: 1, id: ctx.id, to: ctx.to, from: ctx.me, cls: input.cls, kind: input.kind, moduleId: input.moduleId,
    key: ctx.key, actionable, sealed, count,
    at: Math.max(ctx.now, (prev?.item.at ?? 0) + 1),
    firstAt: continuing ? before.firstAt : ctx.now,
  };
  if (input.tag !== undefined) doc.tag = input.tag.trim();
  if (input.titleMany !== undefined) doc.titleMany = input.titleMany;
  if (input.bodyIsUserText) doc.bodyIsUserText = true;
  if (input.icon !== undefined) doc.icon = input.icon;
  // The service keeps the words a plain reader should see; ours are kept beside it when they differ.
  if (sealed || (count > 1 && input.titleMany !== undefined)) doc.title = input.title;
  if (sealed && input.body) doc.body = input.body;
  return doc;
}

/** What the section 11 item says: the sealed line when sealed, else the title for this count. */
export function serviceCopy(doc: NoticeExtraDoc, input: NoticeInput): { title: string; body?: string; kind: ServiceKind } {
  const kind: ServiceKind = doc.cls === 'turn' ? 'turn' : doc.cls === 'partner' && doc.sealed ? 'gift' : 'info';
  if (doc.sealed) return { title: pick(SEALED_LINES, doc.id), kind };
  return { title: displayTitleOf(input.title, input.titleMany, doc.count), body: input.body, kind };
}

/** The key of my unresolved, untagged notice of the same module and kind from the last two minutes, if any. */
export function burstKey(
  sent: readonly PreviousSend[],
  want: { to: MemberId; from: MemberId; moduleId: string; kind: string; now: number },
): string | null {
  let best: NoticeExtraDoc | null = null;
  for (const { item, extra } of sent) {
    if (!extra || extra.adopted || !extraApplies(item, extra)) continue;
    if (extra.tag !== undefined || extra.resolvedAt !== undefined) continue;
    if (extra.to !== want.to || extra.from !== want.from || extra.moduleId !== want.moduleId || extra.kind !== want.kind) continue;
    if (want.now - item.at > NOTIFY_CONFIG.burstWindowMs) continue;
    if (!best || extra.at > best.at) best = extra;
  }
  return best?.key ?? null;
}

// ---- my private view of a notice ---------------------------------------------------------------------------

export type MarkState = Pick<NotifyStateDoc, 'seenThrough' | 'marks' | 'bottleCorkedAt'>;
export const NO_MARKS: MarkState = { seenThrough: 0, marks: {}, bottleCorkedAt: 0 };

/** The mark that still belongs to this send of the notice. */
export function markOf(n: Pick<Notice, 'id' | 'at'>, state: MarkState): NoticeMark | undefined {
  const mark = state.marks[n.id];
  return mark?.a === n.at ? mark : undefined;
}

export function isRead(n: Notice, state: MarkState): boolean {
  const mark = markOf(n, state);
  return n.readAt !== undefined || mark?.r !== undefined || (n.at <= state.seenThrough && mark?.u !== 1);
}

export function isConsumed(n: Notice, state: MarkState): boolean {
  return markOf(n, state)?.c === 1;
}

export function isHidden(n: Notice, state: MarkState): boolean {
  return markOf(n, state)?.h === 1;
}

/**
 * Only a tap opens a sealed bottle, and only my private mark `r` says that there was one: the service's `readAt` is
 * also set by leaving the inbox. A section 11 gift has no such glance (it waits until read), so its `readAt` counts.
 */
export function needsTap(n: Pick<Notice, 'sealed' | 'kind'>): boolean {
  return n.sealed && n.kind !== KIND_OF.gift;
}

/** `readAt` as my screens see it: the service's own, my private mark, or `at` itself when `seenThrough` covers it. */
export function withRead(n: Notice, state: MarkState): Notice {
  if (needsTap(n) && isRead(n, state)) return { ...n, readAt: markOf(n, state)?.r ?? n.at };
  if (n.readAt !== undefined || !isRead(n, state)) return n;
  return { ...n, readAt: markOf(n, state)?.r ?? n.at };
}

const newestFirst = (a: Notice, b: Notice): number => b.at - a.at || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0);

/** Actionable and not done: partner class first, then newest. */
export function selectWaiting(all: readonly Notice[]): Notice[] {
  return all
    .filter((n) => n.actionable && n.resolvedAt === undefined)
    .sort((a, b) => Number(b.cls === 'partner') - Number(a.cls === 'partner') || newestFirst(a, b));
}

/** Everything of the last 14 days that is not tucked away, newest first. Waiting items stay whatever their age. */
export function selectItems(all: readonly Notice[], state: MarkState, now: number): Notice[] {
  const { recentDays, maxRows } = NOTIFY_CONFIG.inbox;
  return all
    .filter((n) => (n.actionable && n.resolvedAt === undefined) || (now - n.at <= recentDays * DAY && !isHidden(n, state)))
    .sort(newestFirst)
    .slice(0, maxRows);
}

/**
 * Today's bottle: app news that is not opened, corked, retired or more than a week old. Having looked round the inbox
 * (`seenThrough`) does not empty it: the card shows five lines, and the rest would be gone before anybody saw them.
 */
export function selectBottle(all: readonly Notice[], state: MarkState, now: number): Notice[] {
  return all
    .filter((n) => n.cls === 'app' && n.resolvedAt === undefined && n.readAt === undefined && !isHidden(n, state)
      && n.at > state.bottleCorkedAt && now - n.at <= NOTIFY_CONFIG.bottle.maxAgeDays * DAY)
    .sort(newestFirst);
}

/** Partner and turn bottles that are unresolved, not read and not hidden. App news never lights the bell. */
export function countUnread(all: readonly Notice[], state: MarkState): number {
  return all.filter((n) => n.cls !== 'app' && n.resolvedAt === undefined && !isRead(n, state) && !isHidden(n, state)).length;
}

/** Mark ids that no longer say anything: the notice is gone, was sent again, or `seenThrough` says the same. */
export function staleMarks(all: readonly Notice[], state: MarkState): string[] {
  const byId = new Map(all.map((n) => [n.id, n]));
  return Object.keys(state.marks).filter((id) => {
    const mark = state.marks[id]!;
    const notice = byId.get(id);
    if (!notice || mark.a !== notice.at) return true;
    const opened = notice.sealed && mark.r !== undefined; // forgetting it would seal the bottle again
    const late = mark.u === 1 && mark.r === undefined && notice.readAt === undefined;
    return mark.a <= state.seenThrough && mark.h === undefined && !opened && !late;
  });
}

// ---- sealed view ---------------------------------------------------------------------------------------------

export type Surface = 'toast' | 'tray' | 'row';
export interface NoticeView {
  sealed: boolean;
  /** Which words to show when sealed: the toast line, "A bottle for you", or "A bottle from {partner}". */
  title: string | null;
  body?: string;
}

/**
 * How a notice shows on one surface (spec 4.4). `title` is null when the caller fills in the fixed sealed words.
 * An inbox row opens up once it is read or resolved; the discreet preference touches toasts only.
 */
export function viewFor(n: Notice, surface: Surface, prefs: Pick<NotifyPrefs, 'discreet'>): NoticeView {
  // `readAt === at` only says that the inbox was looked at (see withRead): the wax stays on until a tap.
  const opened = (n.readAt !== undefined && n.readAt !== n.at) || n.resolvedAt !== undefined;
  const sealed = surface === 'toast' ? n.sealed || prefs.discreet : surface === 'row' ? n.sealed && !opened : n.sealed;
  if (!sealed) return { sealed, title: n.displayTitle, body: n.body };
  return { sealed, title: surface === 'toast' ? sealedLine(n.id) : null };
}

export function sealedLine(noticeId: string): string {
  return pick(SEALED_LINES, noticeId);
}

// ---- late resolves ----------------------------------------------------------------------------------------------

/** A resolve that came before its notice did. Kept on this device for a day. */
export interface LateResolve { x: string; to: MemberId; at: number }
const LATE_MAX = 50;
const LATE_MS = DAY;

export function addLateResolve(list: readonly LateResolve[], entry: LateResolve): LateResolve[] {
  const rest = list.filter((e) => entry.at - e.at < LATE_MS && !(e.x === entry.x && e.to === entry.to));
  return [...rest, entry].slice(-LATE_MAX);
}

/** Is this notice one that was already resolved before it arrived? A later send with the same tag is a new run. */
export function matchesLate(list: readonly LateResolve[], n: Notice, now: number): boolean {
  return list.some((e) => e.to === n.to && (e.x === n.tag || e.x === n.id) && n.at <= e.at && now - e.at < LATE_MS);
}

/** Does `x` (a tag or an id) name this notice? */
export function isNamed(n: Notice, x: string): boolean {
  return n.id === x || n.tag === x;
}

