// Tide Question — every rule that needs no React, no network and no clock of its own. Time, today's key and
// the member ids are always passed in, so the same input gives the same output on both phones and in tests.
import type { AnswerValue, Prompt } from '@/kits/us-prompt-kit';
import {
  ASHORE_DAYS, FINISH_MAX, MAX_SWAPS, MILESTONES, NOTE_MAX, PEARL_WINDOW_MS, TEASER_MAX, TEXT_MAX,
} from './model';
import type { LocalDay, Mark, MemberId, Phase, Shelf, TideAnswer, TideDay } from './model';

const DAY_MS = 86_400_000;

// ── days ───────────────────────────────────────────────────────────────────────────────────────────────────

export function isDayKey(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = dayToUtc(s);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s;
}

function dayToUtc(d: LocalDay): number {
  const [y, m, dd] = d.split('-').map(Number);
  return Date.UTC(y, (m ?? 1) - 1, dd ?? 1);
}

/** Whole calendar days from `b` to `a` (positive when `a` is later). */
export function diffDays(a: LocalDay, b: LocalDay): number {
  return Math.round((dayToUtc(a) - dayToUtc(b)) / DAY_MS);
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October',
  'November', 'December'];
export function monthName(d: LocalDay): string {
  return MONTHS[Number(d.slice(5, 7)) - 1] ?? '';
}

/** A day document as stored may lack fields (a doc created by an offline mark merge). Fill the gaps. */
export function normDay(id: string, data: Partial<TideDay> | null | undefined): TideDay {
  const d = data ?? {};
  return {
    ...d,
    v: 1,
    day: d.day ?? id,
    promptId: d.promptId ?? '',
    promptText: d.promptText ?? '',
    form: d.form ?? 'text',
    depth: d.depth ?? 1,
    source: d.source ?? 'pack',
    passed: Array.isArray(d.passed) ? d.passed : [],
    answered: d.answered ?? {},
    seen: d.seen ?? {},
    starred: d.starred ?? {},
  };
}

// ── which prompt a day is about ────────────────────────────────────────────────────────────────────────────

function liveMarks(d: TideDay): [MemberId, Mark][] {
  const out: [MemberId, Mark][] = [];
  // A mark without its prompt is the shadow of a flag merged onto a mark that was taken back meanwhile: not a mark.
  for (const [id, m] of Object.entries(d.answered ?? {})) if (m != null && typeof m.p === 'string' && m.p) out.push([id, m]);
  return out.sort((a, b) => a[1].at - b[1].at || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

export function hasMark(d: TideDay): boolean {
  return liveMarks(d).length > 0;
}

/** The earliest answer pins the prompt. Members whose mark is for another prompt are `displaced`. */
export function resolveDay(d: TideDay): { promptId: string | undefined; displaced: MemberId[] } {
  const marks = liveMarks(d);
  if (marks.length === 0) return { promptId: d.promptId || undefined, displaced: [] };
  const pinned = marks[0][1].p;
  return { promptId: pinned, displaced: marks.filter(([, m]) => m.p !== pinned).map(([id]) => id) };
}

/** A member's mark, only if it is for the prompt the day is really about. */
export function effectiveMark(d: TideDay, member: MemberId | null | undefined): Mark | null {
  if (!member) return null;
  const m = d.answered?.[member];
  return m && m.p === resolveDay(d).promptId ? m : null;
}

/** The effective marks, earlier first (ties broken by member id). */
export function marksFor(d: TideDay): Mark[] {
  const p = resolveDay(d).promptId;
  return liveMarks(d).filter(([, m]) => m.p === p).map(([, m]) => m);
}

// ── phase and shelf ────────────────────────────────────────────────────────────────────────────────────────

export function phaseOf(d: TideDay, me: MemberId, partner: MemberId | null): Phase {
  if (d.pairedAt) return d.seen?.[me] ? 'open' : 'ready';
  const m = effectiveMark(d, me);
  const t = effectiveMark(d, partner);
  if (m && t) return 'ready';
  if (m) return m.early ? 'mine-sent' : 'mine-only';
  if (t) return t.early ? 'theirs-sent' : 'theirs-only';
  return 'fresh';
}

export function shelfOf(d: TideDay, me: MemberId, partner: MemberId | null, today: LocalDay, drifted: boolean): Shelf {
  const phase = phaseOf(d, me, partner);
  if (phase === 'open') return 'history';
  if (phase === 'ready') return 'ready';
  if (d.day > today) return phase === 'theirs-only' || phase === 'theirs-sent' ? 'early' : 'hidden';
  if (d.day === today) return 'today';
  if (drifted && !effectiveMark(d, me)) return 'driftwood';
  return diffDays(today, d.day) <= ASHORE_DAYS ? 'ashore' : 'driftwood';
}

export interface Shelves {
  today: TideDay | undefined;
  early: TideDay[];
  ready: TideDay[];
  ashore: TideDay[];
  /** driftwood I have not answered */
  driftOpen: TideDay[];
  /** driftwood I answered */
  driftTucked: TideDay[];
  history: TideDay[];
}

/** Sort every day doc onto its shelf. All lists are newest first. Docs without a prompt are skipped. */
export function shelve(
  days: TideDay[], me: MemberId, partner: MemberId | null, today: LocalDay, drifted: ReadonlySet<LocalDay>,
): Shelves {
  const out: Shelves = { today: undefined, early: [], ready: [], ashore: [], driftOpen: [], driftTucked: [], history: [] };
  const sorted = [...days].sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
  for (const d of sorted) {
    if (d.day === today) out.today = d;
    if (!resolveDay(d).promptId) continue;
    const shelf = shelfOf(d, me, partner, today, drifted.has(d.day));
    if (shelf === 'history') out.history.push(d);
    else if (shelf === 'ready') out.ready.push(d);
    else if (shelf === 'early') out.early.push(d);
    else if (shelf === 'ashore') out.ashore.push(d);
    else if (shelf === 'driftwood') (effectiveMark(d, me) ? out.driftTucked : out.driftOpen).push(d);
  }
  return out;
}

export type RowPill = 'new' | 'mine' | 'sent' | 'theirs';
/** The state pill of a tray row. It only ever describes what is there, never what is absent. */
export function rowPill(phase: Phase): RowPill {
  if (phase === 'mine-only') return 'mine';
  if (phase === 'mine-sent') return 'sent';
  if (phase === 'theirs-only' || phase === 'theirs-sent') return 'theirs';
  return 'new';
}

// ── swap ───────────────────────────────────────────────────────────────────────────────────────────────────

export type SwapState = 'ok' | 'offline' | 'limit' | 'no';
export function swapState(d: TideDay, o: { online: boolean; shelf: Shelf }): SwapState {
  if (hasMark(d) || d.pairedAt || d.source !== 'pack') return 'no';
  if (o.shelf !== 'today' && o.shelf !== 'ashore') return 'no';
  if (d.passed.length >= MAX_SWAPS) return 'limit';
  return o.online ? 'ok' : 'offline';
}

/** Every prompt id that has ever been on the table: dealt, pinned by a mark, or swapped away. */
export function usedPromptIds(days: TideDay[]): Set<string> {
  const used = new Set<string>();
  for (const d of days) {
    if (d.promptId) used.add(d.promptId);
    for (const p of d.passed ?? []) used.add(p);
    for (const [, m] of liveMarks(d)) used.add(m.p);
  }
  return used;
}

// ── pairing ────────────────────────────────────────────────────────────────────────────────────────────────

/** Same local-day key, or sealed within 12 hours of each other (midnight straddles, two time zones). */
export function earnsPearl(a: Pick<Mark, 'at' | 'on'>, b: Pick<Mark, 'at' | 'on'>): boolean {
  return a.on === b.on || Math.abs(a.at - b.at) <= PEARL_WINDOW_MS;
}

/** The pearl day a fresh pairing may claim: the later mark's day, unless another doc carries it. Never on Swim: it pays nothing, so it must not use the day's Pearl up. */
export function pearlDayFor(d: TideDay, allDays: TideDay[]): LocalDay | null {
  const marks = marksFor(d);
  if (marks.length < 2 || d.depth >= 3) return null;
  const [a, b] = marks;
  if (!earnsPearl(a, b)) return null;
  const candidate = b.on;
  return allDays.some((x) => x.day !== d.day && x.pearlDay === candidate) ? null : candidate;
}

export function togetherCount(days: TideDay[]): number {
  let n = 0;
  for (const d of days) if (d.pairedAt) n++;
  return n;
}

/** Which question of the lifetime count this day was: 1 for the first pair, null while it is not paired. */
export function pairRank(d: TideDay, allDays: TideDay[]): number | null {
  if (!d.pairedAt) return null;
  const at = d.pairedAt;
  return 1 + allDays.filter((x) => x.day !== d.day && !!x.pairedAt && (x.pairedAt < at || (x.pairedAt === at && x.day < d.day))).length;
}

export function milestoneFor(count: number): number | null {
  return MILESTONES.includes(count) ? count : null;
}

export function isKept(d: TideDay): boolean {
  return Object.values(d.starred ?? {}).some((v) => v === true);
}

// ── teaser ─────────────────────────────────────────────────────────────────────────────────────────────────

const TEASER_OK = /^[\p{L}\p{N}\p{M}\p{Extended_Pictographic}\u200d\ufe0f'’\-!?]+$/u;

/** One word, 1 to 16 characters, or nothing. `ok: false` means "One word, up to 16 characters". */
export function cleanTeaser(input: string | null | undefined): { ok: true; teaser: string | undefined } | { ok: false } {
  const s = (input ?? '').trim();
  if (s === '') return { ok: true, teaser: undefined };
  if (/\s/.test(s) || Array.from(s).length > TEASER_MAX || !TEASER_OK.test(s)) return { ok: false };
  return { ok: true, teaser: s };
}

// ── answers ────────────────────────────────────────────────────────────────────────────────────────────────

type PromptShape = Pick<Prompt, 'form' | 'options' | 'slider'>;
export type AnswerProblem = 'empty' | 'too-long' | 'note-too-long' | 'wrong-form';

const EMOJI_RE = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

function noteOf(v: AnswerValue): string | undefined {
  return 'note' in v && typeof v.note === 'string' ? v.note : undefined;
}

/** null when the value is a complete answer to the prompt; otherwise why not. */
export function validateAnswer(prompt: PromptShape, value: AnswerValue | null | undefined): AnswerProblem | null {
  if (value == null) return 'empty';
  if (value.form !== prompt.form) return 'wrong-form';
  if ((noteOf(value) ?? '').trim().length > NOTE_MAX) return 'note-too-long';
  switch (value.form) {
    case 'text':
    case 'finish': {
      const t = (value.text ?? '').trim();
      if (t.length === 0) return 'empty';
      return t.length > (value.form === 'text' ? TEXT_MAX : FINISH_MAX) ? 'too-long' : null;
    }
    case 'pick-one': {
      const n = prompt.options?.length ?? 0;
      return Number.isInteger(value.pick) && value.pick >= 0 && value.pick < n ? null : 'empty';
    }
    case 'this-or-that':
      return value.pick === 0 || value.pick === 1 ? null : 'empty';
    case 'slider':
      return Number.isInteger(value.at) && value.at >= 0 && value.at <= 100 ? null : 'empty';
    case 'emoji': {
      const list = Array.isArray(value.emoji) ? value.emoji.filter((e) => typeof e === 'string' && EMOJI_RE.test(e)) : [];
      return list.length >= 1 && list.length <= 3 && list.length === value.emoji.length ? null : 'empty';
    }
    default:
      return 'wrong-form';
  }
}

/** Trim text and notes; inner line breaks are kept. Call after validateAnswer. */
export function tidyAnswer(value: AnswerValue): AnswerValue {
  if (value.form === 'text' || value.form === 'finish') return { ...value, text: value.text.trim() };
  const note = noteOf(value)?.trim();
  const { note: _drop, ...rest } = value as AnswerValue & { note?: string };
  return (note ? { ...rest, note } : rest) as AnswerValue;
}

/** Human-readable copy of a choice at answer time; '' for text forms. It may hold {partner} / {me}: see labelText. */
export function labelOf(prompt: PromptShape, value: AnswerValue | null | undefined): string {
  if (value == null) return '';
  switch (value.form) {
    case 'pick-one':
    case 'this-or-that':
      return prompt.options?.[value.pick] ?? '';
    case 'slider': {
      if (value.at === 50) return 'right in the middle';
      const side = value.at < 50 ? prompt.slider?.left : prompt.slider?.right;
      return side ? `${value.at} / 100, toward '${side}'` : `${value.at} / 100`;
    }
    case 'emoji':
      return value.emoji.join(' ');
    default:
      return '';
  }
}

/** The author of an answer and the person they call their partner. */
export interface AuthorNames { me: string; partner: string }

/** A saved label with its names filled in, as its author meant it: "After {partner}" by Sam reads "After Robin". */
export function labelText(label: string, author: AuthorNames): string {
  return fill(label, { me: author.me, partner: author.partner });
}

/** Every word of an answer, for search: text, label and note. */
export function answerWords(a: TideAnswer | null | undefined, author: AuthorNames): string {
  if (!a || a.form === 'in-person' || !a.value) return a?.form === 'in-person' ? 'saved for in person' : '';
  const v = a.value;
  const text = v.form === 'text' || v.form === 'finish' ? v.text : '';
  return [text, labelText(a.label, author), noteOf(v) ?? ''].filter(Boolean).join(' ');
}

export function truncate(s: string, max: number): string {
  const chars = Array.from(s.replace(/\s+/g, ' ').trim());
  return chars.length <= max ? chars.join('') : `${chars.slice(0, max - 1).join('').trimEnd()}…`;
}

/** Like truncate, but it lets go at a word: for questions, which read badly when cut inside one. */
export function excerpt(s: string, max: number): string {
  const cut = truncate(s, max);
  if (!cut.endsWith('…') || cut === s) return cut;
  const flat = s.replace(/\s+/g, ' ').trim();
  const kept = cut.slice(0, -1);
  if (/\s/.test(flat.charAt(kept.length))) return cut;
  const space = kept.lastIndexOf(' ');
  return space > kept.length / 2 ? `${kept.slice(0, space).replace(/[\s,;:–-]+$/, '')}…` : cut;
}

/** One line for a keepsake side or a history snippet: the text or the label, cut to `max` characters. */
export function sideLine(a: TideAnswer | null | undefined, author: AuthorNames, max = 140): string {
  if (!a) return '';
  if (a.form === 'in-person') return 'Saved for in person';
  const v = a.value;
  const text = v && (v.form === 'text' || v.form === 'finish') ? v.text : labelText(a.label, author);
  return truncate(text, max);
}

/** May this pair become a keepsake? Splash and Wade only, both bodies present, neither saved for in person. */
export function keepable(d: TideDay, a: TideAnswer | null | undefined, b: TideAnswer | null | undefined): boolean {
  return d.depth <= 2 && !!a && !!b && a.form !== 'in-person' && b.form !== 'in-person';
}

// ── search ─────────────────────────────────────────────────────────────────────────────────────────────────

export function normalize(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Trim; at least 2 characters; every whitespace-separated term must be a substring of the day's haystack. */
export function searchDays<T>(items: T[], query: string, haystack: (item: T) => string): T[] {
  const q = normalize(query.trim());
  if (q.length < 2) return items;
  const terms = q.split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    const hay = normalize(haystack(item));
    return terms.every((t) => hay.includes(t));
  });
}

// ── rotating lines ─────────────────────────────────────────────────────────────────────────────────────────

/** A line chosen from the seed alone, so both phones and every re-render agree. */
export function pickLine<T>(seed: string, lines: readonly T[]): T {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d) >>> 0;
  h ^= h >>> 12;
  return lines[(h >>> 0) % lines.length];
}

export function fill(line: string, vars: Record<string, string>): string {
  return line.replace(/\{(\w+)\}/g, (all, k: string) => vars[k] ?? all);
}

// ── widget ─────────────────────────────────────────────────────────────────────────────────────────────────

export type WidgetKind = 'ready' | 'theirs' | 'mine' | 'opened' | 'invite' | 'idle';
export interface WidgetState {
  kind: WidgetKind;
  text: string;
  sub?: string;
  /** set when a tap should open that day instead of Home */
  dayId?: LocalDay;
  count: number;
  accent: boolean;
}
export interface WidgetInput {
  days: TideDay[];
  me: MemberId;
  partner: MemberId | null;
  partnerName: string;
  today: LocalDay;
  /** local minutes since midnight on this phone */
  minutesNow: number;
  /** 'HH:mm' or null for "whenever I open the app" */
  deliverAt: string | null;
  invite: boolean;
  /** fills the prompt kit's {partner} / {me} tokens for this viewer */
  render?: (text: string) => string;
}

export function parseClock(hhmm: string | null | undefined): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm ?? '');
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : null;
}

export function widgetState(i: WidgetInput): WidgetState {
  const count = togetherCount(i.days);
  const countLine = count > 0 ? `${count} answered together` : undefined;
  const base = { count, accent: false };
  const live = i.days.filter((d) => !!resolveDay(d).promptId);
  const ready = live.filter((d) => phaseOf(d, i.me, i.partner) === 'ready').sort((a, b) => (a.day < b.day ? 1 : -1))[0];
  if (ready) return { ...base, kind: 'ready', text: 'Two clamshells ready to open', dayId: ready.day, accent: true };

  const today = live.find((d) => d.day === i.today);
  const phase = today ? phaseOf(today, i.me, i.partner) : 'fresh';
  if (phase === 'theirs-only' || phase === 'theirs-sent') {
    return { ...base, kind: 'theirs', text: `${i.partnerName} left an answer in today's clamshell` };
  }
  if (phase === 'mine-only' || phase === 'mine-sent') return { ...base, kind: 'mine', text: 'Yours is tucked in', sub: countLine };
  if (phase === 'open') return { ...base, kind: 'opened', text: 'Opened today', sub: countLine };

  const at = parseClock(i.deliverAt);
  const due = at === null || i.minutesNow >= at;
  if (i.invite && due) {
    const quote = today && today.depth < 3 && today.promptText ? excerpt((i.render ?? ((t: string) => t))(today.promptText), 60) : undefined;
    return { ...base, kind: 'invite', text: 'A new question washed up', sub: quote };
  }
  const next = !due && i.deliverAt ? `Next one around ${i.deliverAt}` : undefined;
  return { ...base, kind: 'idle', text: 'Tide Question', sub: next ?? countLine };
}

// ── Home's Today row ───────────────────────────────────────────────────────────────────────────────────────

/**
 * Today's state for Home, or null while there is nothing to say: nobody has answered, and it is either before my
 * delivery time or I switched the invitation off. Home counts everything but 'open' as complete.
 */
export function todayState(i: Pick<WidgetInput, 'days' | 'me' | 'partner' | 'today' | 'minutesNow' | 'deliverAt' | 'invite'>): 'open' | 'saved-for-partner' | 'done' | null {
  const today = i.days.find((d) => d.day === i.today);
  const phase = today && resolveDay(today).promptId ? phaseOf(today, i.me, i.partner) : 'fresh';
  if (phase === 'ready' || phase === 'open') return 'done';
  if (phase === 'mine-only' || phase === 'mine-sent') return 'saved-for-partner';
  if (phase === 'theirs-only' || phase === 'theirs-sent') return 'open';
  const at = parseClock(i.deliverAt);
  return i.invite && (at === null || i.minutesNow >= at) ? 'open' : null;
}

// ── notices ────────────────────────────────────────────────────────────────────────────────────────────────

const NOTICE_RE = /^us-tide-question:(in|ahead|ready):(\d{4}-\d{2}-\d{2})(?::|$)/;

/**
 * The notices in my inbox that no longer say anything true: "add yours whenever" once mine is in, "ready to open"
 * once I have looked. An answer sealed offline can bring its notice in long after I sealed mine.
 */
export function staleNotices(keys: readonly (string | null | undefined)[], byId: ReadonlyMap<LocalDay, TideDay>, me: MemberId): string[] {
  return keys.filter((key): key is string => {
    const m = NOTICE_RE.exec(key ?? '');
    const d = m && byId.get(m[2]);
    if (!d) return false;
    return m[1] === 'ready' ? !!d.seen[me] : !!d.pairedAt || effectiveMark(d, me) !== null;
  });
}

// ── drafts ─────────────────────────────────────────────────────────────────────────────────────────────────

/** The typed words of an answer: its text, or the note beside a choice. */
export function answerText(v: AnswerValue | null | undefined): string {
  if (!v) return '';
  return ((v.form === 'text' || v.form === 'finish' ? v.text : noteOf(v)) ?? '').trim();
}

/** Nothing worth saving. */
export function isBlank(v: AnswerValue | null | undefined): boolean {
  if (!v) return true;
  if (v.form === 'text' || v.form === 'finish') return v.text.trim() === '';
  if (v.form === 'emoji') return v.emoji.length === 0;
  return false;
}

/** Old words moved into the answer of a new question, or null when that form needs a choice first. */
export function carryWords(form: AnswerValue['form'], text: string): AnswerValue | null {
  if (form === 'text') return { form, text: Array.from(text).slice(0, TEXT_MAX).join('') };
  if (form === 'finish') return { form, text: Array.from(text.replace(/\s+/g, ' ')).slice(0, FINISH_MAX).join('') };
  return null;
}
