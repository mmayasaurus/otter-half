// Envelope: pure rules (spec 4.3). `now` is server time and `today` the local day it falls on.
import type { Json } from '@/core/sdk';
import { formatTime } from '@/core/ui';
import type { UsRef } from '@/kits/us-common-kit';
import { SealError } from './errors';
import { MAX_BODY_BYTES, MAX_META_BYTES, jsonBytes } from './ids';
import type { Envelope, EnvelopeBox, EnvelopeDoc, LocalDay, MemberId, OpenStampDoc, RevealRule, SealStrength } from './types';

export type DoneLookup = (ref: UsRef) => number | undefined;

export function canOpen(e: Envelope<unknown>, now: number, today: LocalDay, doneAt?: DoneLookup): boolean {
  return ruleMet(e.rule, e.releasedAt, now, today, doneAt);
}

export function ruleMet(rule: RevealRule, releasedAt: number | undefined, now: number, today: LocalDay, doneAt?: DoneLookup): boolean {
  switch (rule.type) {
    case 'at': return now >= rule.when;
    case 'on-day': return today >= rule.day;
    case 'reader-choice': return true;
    case 'after': return typeof doneAt?.(rule.ref) === 'number';
    case 'author': return typeof releasedAt === 'number';
    default: return false; // 'both-in' is not an envelope rule
  }
}

/** The "let them know" default: off for reader-choice (opening it discloses something), on otherwise. */
export function defaultTellSender(rule: RevealRule): boolean {
  return rule.type !== 'reader-choice';
}

// ----------------------------------------------------------------------------------------------- validation

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Stored reader-choice labels never start with "open when". */
export function cleanChoiceLabel(label: string): string {
  return label.trim().replace(/^open\s+when\b[\s,:-]*/i, '').trim();
}

/** Validates and normalises a rule for an envelope of the given strength; throws SealError('bad-rule'). */
export function normaliseRule(rule: RevealRule, strength: SealStrength): RevealRule {
  if (!rule || typeof rule !== 'object') throw new SealError('bad-rule');
  if ((rule.type === 'author') !== (strength === 'strict')) throw new SealError('bad-rule');
  switch (rule.type) {
    case 'at':
      if (!Number.isFinite(rule.when)) throw new SealError('bad-rule');
      return { type: 'at', when: rule.when };
    case 'on-day':
      if (typeof rule.day !== 'string' || !DAY_RE.test(rule.day)) throw new SealError('bad-rule');
      return { type: 'on-day', day: rule.day };
    case 'reader-choice': {
      const label = typeof rule.label === 'string' ? cleanChoiceLabel(rule.label) : '';
      if (label.length < 1 || label.length > 80) throw new SealError('bad-rule');
      return { type: 'reader-choice', label };
    }
    case 'after': {
      const ref = rule.ref;
      if (!ref || typeof ref.module !== 'string' || typeof ref.kind !== 'string' || typeof ref.id !== 'string') throw new SealError('bad-rule');
      return { type: 'after', ref };
    }
    case 'author': return { type: 'author' };
    default: throw new SealError('bad-rule');
  }
}

export function cleanLabel(label: unknown): string {
  const text = typeof label === 'string' ? label.trim() : '';
  if (text.length < 1 || text.length > 60) throw new SealError('bad-rule', 'us-seal-kit: an envelope label is 1–60 characters');
  return text;
}
export function checkEnvelopeSizes(body: unknown, meta: unknown): void {
  if (body !== undefined && jsonBytes(body) > MAX_BODY_BYTES) throw new SealError('too-big');
  if (meta !== undefined && jsonBytes(meta) > MAX_META_BYTES) throw new SealError('too-big');
}

// ---------------------------------------------------------------------------------------------- viewer state

export interface EnvelopeEntry<T = Json> {
  id: string;
  /** the shared doc `<id>` */
  main?: EnvelopeDoc<T>;
  /** the author's private strict doc `<id>.p` */
  strict?: EnvelopeDoc<T>;
  /** the reader's private open stamp `<id>.o` */
  stamp?: OpenStampDoc;
}
export interface ViewCtx {
  me: MemberId;
  partner?: MemberId | null;
  now: number;
  today: LocalDay;
  doneAt?: DoneLookup;
}
export interface EnvelopeView<T> { envelope: Envelope<T>; hidden: boolean; openable: boolean; openableSince?: number }

const present = <V>(v: V | null | undefined): v is V => v !== undefined && v !== null;

/** One envelope as the viewer may see it, or undefined when it does not exist for them (deleted, not theirs). */
export function viewEnvelope<T>(entry: EnvelopeEntry<T>, ctx: ViewCtx): EnvelopeView<T> | undefined {
  const base = entry.main ?? entry.strict;
  if (!base || base.kind !== 'envelope') return undefined;
  if (present(entry.main?.deletedAt) || present(entry.strict?.deletedAt)) return undefined;
  const mine = base.from === ctx.me;
  if (!mine && !entry.main) return undefined;
  const to: MemberId = mine ? (base.to === 'partner' ? ctx.partner ?? 'partner' : base.to) : ctx.me;
  const releasedAt = entry.main?.releasedAt ?? undefined;
  const openable = ruleMet(base.rule, releasedAt, ctx.now, ctx.today, ctx.doneAt);
  const sharedOpen = entry.main?.openedAt ?? undefined;
  const privateOpen = mine ? undefined : entry.stamp?.openedAt ?? undefined;
  const openedAt = mine ? sharedOpen : sharedOpen ?? privateOpen;
  const opened = openedAt !== undefined;

  let state: Envelope<T>['state'];
  if (mine) {
    if (base.strength === 'strict' && releasedAt === undefined) state = 'unreleased';
    else if (opened) state = 'opened';
    else state = openable ? 'openable' : 'sealed';
  } else state = opened ? 'opened' : openable ? 'openable' : 'sealed';

  const envelope: Envelope<T> = {
    id: entry.id, from: base.from, to, label: base.label, rule: base.rule, strength: base.strength,
    createdAt: base.createdAt, mine, state,
    tellSender: opened ? sharedOpen !== undefined : defaultTellSender(base.rule),
  };
  const authorBody = entry.strict?.body ?? entry.main?.body;
  const body = mine ? authorBody : opened ? entry.main?.body : undefined;
  if (present(body)) envelope.body = body;
  const meta = entry.main?.meta ?? entry.strict?.meta;
  if (present(meta)) envelope.meta = meta;
  const editedAt = entry.main?.editedAt ?? entry.strict?.editedAt;
  if (present(editedAt)) envelope.editedAt = editedAt;
  if (releasedAt !== undefined) envelope.releasedAt = releasedAt;
  if (openedAt !== undefined) envelope.openedAt = openedAt;

  const hidden = !mine && !opened && !openable && base.hideUntilOpenable === true;
  const view: EnvelopeView<T> = { envelope, hidden, openable };
  const since = openable ? openableSince(base, releasedAt, ctx) : undefined;
  if (since !== undefined) view.openableSince = since;
  return view;
}

function dayStart(day: LocalDay): number {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}
function openableSince(doc: EnvelopeDoc<unknown>, releasedAt: number | undefined, ctx: ViewCtx): number | undefined {
  switch (doc.rule.type) {
    case 'at': return doc.rule.when;
    case 'on-day': return dayStart(doc.rule.day);
    case 'reader-choice': return doc.createdAt;
    case 'after': return ctx.doneAt?.(doc.rule.ref);
    case 'author': return releasedAt;
    default: return undefined;
  }
}
function opensSoonest(e: Envelope<unknown>): number | undefined {
  if (e.rule.type === 'at') return e.rule.when;
  if (e.rule.type === 'on-day') return dayStart(e.rule.day);
  return undefined;
}

/** When a rule with a date or a time opens on this phone (a day begins at local midnight); undefined for the others. */
export function ruleOpensAt(rule: RevealRule | undefined): number | undefined {
  if (rule?.type === 'at') return rule.when;
  if (rule?.type !== 'on-day') return undefined;
  const [y, m, d] = rule.day.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1).getTime();
}

/** When the next dated or timed envelope of a collection opens; undefined when none is waiting. */
export function nextOpeningAt(entries: Iterable<EnvelopeEntry<unknown>>, now: number): number | undefined {
  let next: number | undefined;
  for (const { main } of entries) {
    const at = ruleOpensAt(main?.rule);
    if (at === undefined || at <= now) continue;
    if (next === undefined || at < next) next = at;
  }
  return next;
}

const newestFirst = (a: Envelope<unknown>, b: Envelope<unknown>): number =>
  b.createdAt - a.createdAt || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0);

/** Box membership and order (spec 4.3). No box = everything visible to me, newest first. */
export function boxEnvelopes<T>(entries: Iterable<EnvelopeEntry<T>>, ctx: ViewCtx, box?: EnvelopeBox): Envelope<T>[] {
  const views: EnvelopeView<T>[] = [];
  for (const entry of entries) {
    const v = viewEnvelope(entry, ctx);
    if (v && !v.hidden) views.push(v);
  }
  if (box === 'sent') return views.filter((v) => v.envelope.mine).map((v) => v.envelope).sort(newestFirst);
  if (box === 'opened') {
    return views.filter((v) => !v.envelope.mine && v.envelope.state === 'opened').map((v) => v.envelope)
      .sort((a, b) => (b.openedAt ?? 0) - (a.openedAt ?? 0) || newestFirst(a, b));
  }
  if (box === 'inbox') {
    const mineToOpen = views.filter((v) => !v.envelope.mine && v.envelope.state !== 'opened');
    const rank = (v: EnvelopeView<T>): number => (v.openable ? 0 : opensSoonest(v.envelope) !== undefined ? 1 : 2);
    return mineToOpen.sort((x, y) => {
      const rx = rank(x);
      const ry = rank(y);
      if (rx !== ry) return rx - ry;
      if (rx === 0) return (y.openableSince ?? 0) - (x.openableSince ?? 0) || newestFirst(x.envelope, y.envelope);
      if (rx === 1) return (opensSoonest(x.envelope) ?? 0) - (opensSoonest(y.envelope) ?? 0) || newestFirst(x.envelope, y.envelope);
      return newestFirst(x.envelope, y.envelope);
    }).map((v) => v.envelope);
  }
  return views.map((v) => v.envelope).sort(newestFirst);
}

// -------------------------------------------------------------------------------------------- rule wording

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n: number): string => String(n).padStart(2, '0');

export function localDayOf(ms: number): LocalDay {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
/** Whole calendar days from `a` to `b`. */
export function dayGap(a: LocalDay, b: LocalDay): number {
  return Math.round((dayStart(b) - dayStart(a)) / 86_400_000);
}
/** "14 Feb", with the year when it is not this year: "14 Feb 2028". */
export function dayLabel(day: LocalDay, today: LocalDay): string {
  const [y, m, d] = day.split('-').map(Number);
  const text = `${d ?? 1} ${MONTHS[(m ?? 1) - 1] ?? ''}`;
  return String(y) === today.slice(0, 4) ? text : `${text} ${y}`;
}
/** The time of day in the phone's own style, like everywhere else in the app: "7:30 AM" or "07:30". */
export function clockLabel(ms: number): string {
  return formatTime(ms);
}
function opensOn(day: LocalDay, today: LocalDay): string {
  const gap = dayGap(today, day);
  if (gap <= 1) return 'Opens tomorrow';
  if (gap <= 7) return `Opens in ${gap} days`;
  return `Opens ${dayLabel(day, today)}`;
}

export function describeRule(rule: RevealRule, ctx: { now: number; today: LocalDay; side: 'reader' | 'author';
  openable: boolean; authorName: string; readerName: string }): string {
  const author = ctx.side === 'author';
  switch (rule.type) {
    case 'at':
      if (ctx.openable) return author ? 'Delivered' : 'Ready to open';
      if (rule.when - ctx.now <= 86_400_000) return `Opens at ${clockLabel(rule.when)}`;
      return opensOn(localDayOf(rule.when), ctx.today);
    case 'on-day':
      if (ctx.openable) return author ? 'Delivered' : 'Ready to open';
      return opensOn(rule.day, ctx.today);
    case 'reader-choice':
      return author ? `For when ${rule.label}` : `Open when ${rule.label}`;
    case 'after':
      if (ctx.openable) return author ? 'Delivered' : 'Ready to open';
      return `Opens after ${rule.ref.title}`;
    case 'author':
      if (author) return ctx.openable ? 'Handed over' : 'Yours to hand over';
      return ctx.openable ? 'Ready to open' : `${ctx.authorName} will hand this over`;
    default:
      return '';
  }
}
