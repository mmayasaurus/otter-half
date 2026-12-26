// Every rule of Bottle Notes, pure (spec section 4). Time, zones and people always come in as arguments.
import { rng } from '@/core/gamekit';
import { nextKeyDate, type KeyDate } from '@/kits/us-common-kit';
import type { RevealRule } from '@/kits/us-seal-kit';
import {
  LIMITS, isDrop, metaOf,
  type Bottle, type BottleDraft, type BottleMeta, type DraftRule, type LabelIdea, type LocalDay, type PaperId, type RuleKind,
} from './model';
import { dayDiff, isDay, isTime, zonedInstant } from './time';

// ------------------------------------------------------------------------------------------------- small text

export const hasInk = (text: string | undefined | null): boolean => /\S/.test(text ?? '');

/** At most `max` characters with its lines kept, never ending in half an emoji. */
export function clipTo(s: string, max: number): string {
  const cut = s.slice(0, max);
  return cut.length < s.length && /[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut;
}

/** Trimmed, one line, at most `max` characters, ending in "…" when something was cut. */
export function trimTo(s: string, max: number): string {
  const text = s.replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  let cut = text.slice(0, max - 1);
  if (/[\uD800-\uDBFF]$/.test(cut)) cut = cut.slice(0, -1); // never leave half an emoji behind
  return `${cut.trimEnd()}…`;
}

/** The part after "Open when", tidied (spec 4.3). May be too short or too long: see condOk. */
export function cleanCondition(s: string): string {
  let t = s.replace(/\s+/g, ' ').trim();
  t = t.replace(/^open when(?=$|[\s,:…-])[\s,:…-]*/i, '');
  t = t.replace(/[.!…]$/, '').trimEnd();
  if (!t) return '';
  const first = t.split(' ')[0];
  if (/^I(?:$|['’])/.test(first) || /^\p{Lu}{2}/u.test(first)) return t;
  return t.charAt(0).toLowerCase() + t.slice(1);
}
export const condOk = (cond: string): boolean => cond.length >= LIMITS.condMin && cond.length <= LIMITS.cond;

/** One of a set of lines, the same on every render and on both phones. */
export function pickLine(id: string, slot: string, lines: readonly string[]): string {
  return rng(`${id}:${slot}`).pick(lines);
}

// ------------------------------------------------------------------------------------------------ drafts

const isPhoto = (p: unknown): p is NonNullable<BottleDraft['photo']> =>
  !!p && typeof p === 'object' && typeof (p as { id?: unknown }).id === 'string';

/** A stored draft with every gap filled, so a half-written document can never break the composer. */
export function readDraft(data: Partial<BottleDraft> | null | undefined, fallbackPaper: PaperId = 'sand'): BottleDraft {
  const d = data ?? {};
  return {
    ...d, v: 1, text: typeof d.text === 'string' ? d.text : '', paper: d.paper ?? fallbackPaper,
    photo: isPhoto(d.photo) ? d.photo : null, touchedAt: d.touchedAt ?? 0,
  };
}
/** Nothing worth keeping: left behind silently when the composer closes. */
export const isUntouched = (d: Pick<BottleDraft, 'text' | 'photo'>): boolean => !hasInk(d.text) && !d.photo;
export const canCork = (d: Pick<BottleDraft, 'text' | 'photo'>): boolean => !isUntouched(d);

export interface SealCtx {
  now: number;
  /** my local day */
  today: LocalDay;
  myTz: string;
  /** undefined when the profile does not know it */
  theirTz?: string;
  keyDates: KeyDate[];
}

/** The rule a fresh Cork sheet starts from. */
export function initialRule(d: Pick<BottleDraft, 'rule' | 'idea' | 're'>): DraftRule | null {
  if (d.rule) return d.rule;
  if (d.idea) return { rk: 'when', cond: d.idea.cond };
  if (d.re) return { rk: 'now' };
  return null;
}

const zoneOf = (rule: { zone: 'mine' | 'theirs' }, ctx: Pick<SealCtx, 'myTz' | 'theirTz'>): string =>
  rule.zone === 'theirs' && ctx.theirTz ? ctx.theirTz : ctx.myTz;

/** The instant a date-and-time choice stands for, or null while the fields are incomplete. */
export function instantOf(rule: DraftRule | null | undefined, ctx: Pick<SealCtx, 'myTz' | 'theirTz'>): number | null {
  if (rule?.rk !== 'at' || !isDay(rule.day) || !isTime(rule.time)) return null;
  return zonedInstant(rule.day, rule.time, zoneOf(rule, ctx));
}

export interface KeyDateOption { id: string; title: string; emoji?: string; day: LocalDay; inDays: number }
/** Key dates a bottle can wait for, soonest first. */
export function keyDateOptions(dates: KeyDate[], today: LocalDay): KeyDateOption[] {
  return dates
    .map((d) => ({ d, n: nextKeyDate(d, today) }))
    .filter(({ n }) => n.inDays >= 0 && n.inDays <= LIMITS.maxDays)
    .map(({ d, n }) => ({ id: d.id, title: d.title, ...(d.emoji ? { emoji: d.emoji } : {}), day: n.day, inDays: n.inDays }))
    .sort((a, b) => a.inDays - b.inDays || (a.title < b.title ? -1 : a.title > b.title ? 1 : 0));
}

/** The seal kit's rule for a choice (spec 4.3), or null when the choice is not complete. */
export function ruleFor(draft: Pick<BottleDraft, 'rule'>, ctx: SealCtx): RevealRule | null {
  const r = draft.rule;
  switch (r?.rk) {
    case 'now': return { type: 'at', when: ctx.now };
    case 'at': {
      const when = instantOf(r, ctx);
      return when === null ? null : { type: 'at', when };
    }
    case 'key': {
      const option = keyDateOptions(ctx.keyDates, ctx.today).find((k) => k.id === r.keyDateId);
      return option ? { type: 'on-day', day: option.day } : null;
    }
    case 'when': {
      const label = cleanCondition(r.cond);
      return condOk(label) ? { type: 'reader-choice', label } : null;
    }
    default: return null;
  }
}

export const DEFAULT_LABEL = 'A note in a bottle';
/** The name on the tag: what was typed, or the default of the rule. Always 1–60 characters. */
export function defaultLabel(draft: Pick<BottleDraft, 'rule' | 'label' | 're'>, ctx: Pick<SealCtx, 'keyDates'>): string {
  const r = draft.rule;
  if (r?.rk === 'when') return trimTo(`Open when ${cleanCondition(r.cond)}`, LIMITS.label);
  if (hasInk(draft.label)) return trimTo(draft.label ?? '', LIMITS.label);
  if (draft.re) return trimTo(/^re: /i.test(draft.re.label) ? draft.re.label : `Re: ${draft.re.label}`, LIMITS.label);
  if (r?.rk === 'key') {
    const kd = ctx.keyDates.find((k) => k.id === r.keyDateId);
    if (kd) return trimTo(`For ${kd.title}`, LIMITS.label);
  }
  return DEFAULT_LABEL;
}

export const wantsSurprise = (r: DraftRule | null | undefined): boolean => (r?.rk === 'at' || r?.rk === 'key') && r.surprise === true;

/** What goes on the outside. */
export function metaFor(draft: BottleDraft, ctx: Pick<SealCtx, 'keyDates'>): BottleMeta {
  const rk: RuleKind = draft.rule?.rk ?? 'now';
  const meta: BottleMeta = { k: draft.re ? 'reply' : draft.idea ? 'stash' : 'note', rk };
  if (draft.sticker) meta.st = draft.sticker;
  if (draft.rule?.rk === 'key') {
    const id = draft.rule.keyDateId;
    const kd = ctx.keyDates.find((k) => k.id === id);
    if (kd) meta.kd = { id: kd.id, title: kd.title, ...(kd.emoji ? { emoji: kd.emoji } : {}) };
  }
  if (draft.re) meta.re = draft.re.id;
  if (draft.idea) meta.li = draft.idea.id;
  if (wantsSurprise(draft.rule)) meta.su = true;
  return meta;
}

export type DraftProblem = 'empty' | 'long' | 'no-rule' | 'no-time' | 'soon' | 'far' | 'no-key-date' | 'cond';
/** Why this draft cannot be corked yet, or null. */
export function validateDraft(draft: BottleDraft, ctx: SealCtx): DraftProblem | null {
  if (!canCork(draft)) return 'empty';
  if (draft.text.trimEnd().length > (draft.cap ? LIMITS.dropText : LIMITS.text)) return 'long';
  if (draft.cap) return null;
  const r = draft.rule;
  if (!r) return 'no-rule';
  if (r.rk === 'at') {
    const when = instantOf(r, ctx);
    if (when === null) return 'no-time';
    if (when - ctx.now < LIMITS.leadMs) return 'soon';
    if (when - ctx.now > LIMITS.maxDays * 86_400_000) return 'far';
  }
  if (r.rk === 'key' && !ruleFor(draft, ctx)) return 'no-key-date';
  if (r.rk === 'when' && !condOk(cleanCondition(r.cond))) return 'cond';
  return null;
}

/** The composer's choice, read back from a bottle that was taken back. */
export function ruleFromBottle(e: Bottle, myTz: string, clockIn: (at: number, tz: string) => { day: LocalDay; minute: number }): DraftRule {
  const meta = metaOf(e);
  const surprise = meta.su === true;
  if (e.rule.type === 'reader-choice') return { rk: 'when', cond: e.rule.label };
  if (meta.rk === 'key' && meta.kd) return { rk: 'key', keyDateId: meta.kd.id, surprise };
  if (meta.rk === 'at' && e.rule.type === 'at') {
    const { day, minute } = clockIn(e.rule.when, myTz);
    const two = (n: number): string => String(n).padStart(2, '0');
    return { rk: 'at', day, time: `${two(Math.floor(minute / 60))}:${two(minute % 60)}`, zone: 'mine', surprise };
  }
  return { rk: 'now' };
}

/** A corked bottle as a draft again: everything the writer had put in it. */
export function draftFromBottle(e: Bottle, o: { now: number; myTz: string; keyDates: KeyDate[]; clockIn: typeof import('./time').clockIn }): BottleDraft {
  const meta = metaOf(e);
  const body = e.body;
  const rule = ruleFromBottle(e, o.myTz, o.clockIn);
  const draft: BottleDraft = {
    v: 1, text: body?.text ?? '', paper: body?.paper ?? 'sand', sticker: meta.st ?? null, photo: body?.photo ?? null,
    rule, touchedAt: o.now,
  };
  if (body?.photo) draft.photoSealed = true;
  if (body?.re) draft.re = body.re;
  if (body?.from) draft.from = body.from;
  if (meta.li && e.rule.type === 'reader-choice') draft.idea = { id: meta.li, cond: e.rule.label, starterDismissed: true };
  // The tag comes back only when it was typed: a default one must follow the next choice of rule.
  const kd = meta.kd ? [{ ...meta.kd } as KeyDate] : o.keyDates;
  if (rule.rk !== 'when' && e.label !== defaultLabel({ rule, re: draft.re }, { keyDates: kd })) draft.label = e.label;
  return draft;
}

// ------------------------------------------------------------------------------------------------- the bay

/** When a bottle becomes openable; undefined for one the reader decides about. `tz` is the reader's zone. */
export function readyInstant(e: Pick<Bottle, 'rule'>, tz: string): number | undefined {
  if (e.rule.type === 'at') return e.rule.when;
  if (e.rule.type === 'on-day') return zonedInstant(e.rule.day, '00:00', tz);
  return undefined;
}

/** Openness is the kit's word (`state`), judged by its guarded clock: moving the phone's clock moves no bottle, and the
 *  bay can never call a bottle ready that the opening sheet would refuse. */
export interface BayGroups { ready: Bottle[]; whenever: Bottle[]; onTheWay: Bottle[] }
export function bayGroups(envelopes: Bottle[], tz: string): BayGroups {
  const out: BayGroups = { ready: [], whenever: [], onTheWay: [] };
  for (const e of envelopes) {
    if (isDrop(e) || e.state === 'opened') continue;
    if (e.rule.type === 'reader-choice') out.whenever.push(e);
    else if (e.state === 'openable') out.ready.push(e);
    else out.onTheWay.push(e);
  }
  const at = (e: Bottle): number => readyInstant(e, tz) ?? 0;
  const newest = (a: Bottle, b: Bottle): number => b.createdAt - a.createdAt;
  out.ready.sort((a, b) => at(b) - at(a) || newest(a, b));
  out.whenever.sort(newest);
  out.onTheWay.sort((a, b) => at(a) - at(b) || newest(a, b));
  return out;
}

/** The nearest future moment something turns ready, as a delay between 1 s and 12 h. */
export function nextReadyDelay(envelopes: Bottle[], now: number, tz: string): number | undefined {
  let next: number | undefined;
  for (const e of envelopes) {
    const at = readyInstant(e, tz);
    if (at !== undefined && at > now && (next === undefined || at < next)) next = at;
  }
  return next === undefined ? undefined : Math.min(12 * 3_600_000, Math.max(1000, next - now));
}

export type BayPlace = 'ready' | 'whenever' | 'onTheWay';
export function placesOf(g: BayGroups): Map<string, BayPlace> {
  const map = new Map<string, BayPlace>();
  for (const place of ['ready', 'whenever', 'onTheWay'] as const) for (const e of g[place]) map.set(e.id, place);
  return map;
}
/** What changed on screen: bottles that are new here, and ones that have just turned ready. */
export function bayChanges(before: Map<string, BayPlace>, after: Map<string, BayPlace>): { arrived: string[]; turned: string[] } {
  const arrived: string[] = [];
  const turned: string[] = [];
  for (const [id, place] of after) {
    const was = before.get(id);
    if (was === undefined) arrived.push(id);
    else if (place === 'ready' && was !== 'ready') turned.push(id);
  }
  return { arrived, turned };
}

/** Stable small hash of an id, for looks that are derived and never stored. */
export function hashOf(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
}
export const TINT_COUNT = 6;
export const tintOf = (id: string): number => hashOf(id) % TINT_COUNT;

export const sameWords = (a: string, b: string): boolean => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

// ------------------------------------------------------------------------------------------------ opening

/** Reacting, replying or keeping would show the writer it was opened: ask first. */
export const needsTellFirst = (e: Pick<Bottle, 'state' | 'tellSender'>): boolean => e.state === 'opened' && !e.tellSender;

/** My sent bottles whose opening moment has come and whose reader should hear about it (spec 4.11). */
export function dueReadyNotices(sent: Bottle[], now: number, readerTz: string): Bottle[] {
  return sent.filter((e) => {
    const meta = metaOf(e);
    if (isDrop(e) || !e.mine || e.state === 'opened' || (meta.rk !== 'at' && meta.rk !== 'key')) return false;
    const r = readyInstant(e, readerTz);
    if (r === undefined || r > now || now > r + LIMITS.readyWindowMs) return false;
    return meta.su === true || r - e.createdAt >= LIMITS.readyLeadMs;
  });
}

// ----------------------------------------------------------------------------------------------- letter tin

export const fold = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export function searchLetters(letters: Bottle[], query: string): Bottle[] {
  const q = fold(query.trim());
  if (q.length < 2) return letters;
  const terms = q.split(/\s+/);
  return letters.filter((e) => {
    const cond = e.rule.type === 'reader-choice' ? e.rule.label : '';
    const hay = fold([e.label, cond, e.body?.text ?? '', e.body?.photo?.alt ?? ''].join('\n'));
    return terms.every((t) => hay.includes(t));
  });
}
/** The first words of a letter, for a row. */
export function snippet(body: { text: string; photo?: unknown } | undefined, max: number): string {
  if (!body) return '';
  return hasInk(body.text) ? trimTo(body.text, max) : body.photo ? 'Photo' : '';
}

// ------------------------------------------------------------------------------------------------ the stash

export interface Idea { id: string; text: string; starter?: string; by?: string; wish?: boolean }
/** How many open-when bottles I have prepared. Never changes when my partner opens one. */
export const stashOf = (sent: Bottle[]): Bottle[] => sent.filter((e) => !isDrop(e) && e.rule.type === 'reader-choice');
export const crateCount = (sent: Bottle[]): number => stashOf(sent).length;
export function writtenIdeas(sent: Bottle[]): Set<string> {
  const ids = new Set<string>();
  for (const e of sent) {
    const li = metaOf(e).li;
    if (li) ids.add(li);
  }
  return ids;
}

export type IdeaRow = LabelIdea & { id: string };
export interface CoupleIdeas { wishes: IdeaRow[]; own: IdeaRow[]; live: number }
/** My partner's wishes, and everything else either of us added (my own wishes carry a mark). */
export function sortIdeas(rows: IdeaRow[], me: string): CoupleIdeas {
  const live = rows.filter((r) => r.deletedAt == null && hasInk(r.text)).sort((a, b) => b.at - a.at);
  return { wishes: live.filter((r) => r.wish && r.by !== me), own: live.filter((r) => !r.wish || r.by === me), live: live.length };
}
/** Six ideas for the Cork sheet: wishes first, then our own, then built-ins I have not written yet. */
export function ideaPool(o: { couple: CoupleIdeas; builtIn: Idea[]; written: Set<string> }): Idea[] {
  const mineToWrite = o.couple.own.filter((r) => !r.wish);
  return [...o.couple.wishes, ...mineToWrite, ...o.builtIn.filter((i) => !o.written.has(i.id)), ...o.builtIn.filter((i) => o.written.has(i.id))];
}
export function ideaChips(pool: Idea[], draftId: string, shuffles: number): Idea[] {
  return rng(`${draftId}:${shuffles}`).shuffle(pool).slice(0, 6);
}

// ----------------------------------------------------------------------------------------------- home widget

export type WidgetState = 'capsule' | 'one' | 'many' | 'whenever' | 'write' | 'write-alone';
export function widgetState(o: { capsuleReady: boolean; groups: BayGroups; now: number; paired: boolean }): WidgetState {
  if (o.capsuleReady) return 'capsule';
  if (o.groups.ready.length === 1) return 'one';
  if (o.groups.ready.length > 1) return 'many';
  if (o.groups.whenever.some((e) => o.now - e.createdAt < 7 * 86_400_000)) return 'whenever';
  return o.paired ? 'write' : 'write-alone';
}

// ------------------------------------------------------------------------------------------------- removed

/** Letters I put away in the last 30 days, newest first. */
export function recentlyRemoved(marks: Map<string, number>, now: number): string[] {
  return [...marks].filter(([, at]) => now - at <= LIMITS.removedMs).sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

export { dayDiff };
