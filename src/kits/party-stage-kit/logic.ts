// Pure logic of the Stage Kit. No React, no DOM, no platform imports: everything here runs in node tests.
import type { BubbleState, PartnerState, Who } from './types';

// ---- state helpers for callers -----------------------------------------------------------------

/** false,false → 'empty' · true,false → 'mine' · false,true → 'theirs' · true,true → 'both' */
export function bubbleState(mineSealed: boolean, partnerSealed: boolean): BubbleState {
  if (mineSealed && partnerSealed) return 'both';
  if (mineSealed) return 'mine';
  if (partnerSealed) return 'theirs';
  return 'empty';
}

/** sealed wins over everything; else !online or !inThisGame → 'away'; else typing → 'thinking'; else 'here' */
export function derivePartnerState(i: {
  online: boolean;
  inThisGame: boolean;
  typing?: boolean;
  sealed?: boolean;
}): PartnerState {
  if (i.sealed) return 'sealed';
  if (!i.online || !i.inThisGame) return 'away';
  if (i.typing) return 'thinking';
  return 'here';
}

export const POP_LEAD_MS = 1500;
export const POP_MIN_MS = 300;
export const POP_MAX_MS = 3000;
export const DEFAULT_DELAY_MS = 900;
export const REDUCED_DELAY_MS = 300;
export const MAX_DELAY_MS = 5000;

/** Shared pop moment for two online phones. revealAt = the later of the two sealedAt server times. */
export function popDelay(revealAt: number, nowMs: number): number {
  const d = revealAt + POP_LEAD_MS - nowMs;
  return Number.isFinite(d) && d >= POP_MIN_MS && d <= POP_MAX_MS ? d : DEFAULT_DELAY_MS;
}

export interface RevealTimeline {
  /** both sealed faces swell; null with reduced motion */
  swellAt: number | null;
  popAt: number;
  verdictSoundAt: number;
  bannerAt: number;
  doneAt: number;
}

/** `delay` is clamped to 0..5000; undefined or non-finite → 900 (300 with reduced motion). */
export function revealDelay(delay: number | undefined, reduced: boolean): number {
  if (delay === undefined || !Number.isFinite(delay)) return reduced ? REDUCED_DELAY_MS : DEFAULT_DELAY_MS;
  return Math.min(MAX_DELAY_MS, Math.max(0, delay));
}

/** The reveal ritual as offsets (ms) from mount. */
export function revealTimeline(delay: number | undefined, reduced: boolean): RevealTimeline {
  const d = revealDelay(delay, reduced);
  if (reduced) return { swellAt: null, popAt: d, verdictSoundAt: d + 120, bannerAt: d, doneAt: d + 300 };
  return { swellAt: Math.max(0, d - 300), popAt: d, verdictSoundAt: d + 120, bannerAt: d + 420, doneAt: d + 1200 };
}

// ---- text --------------------------------------------------------------------------------------

/** Newline-free, no leading whitespace, at most `max` code points. */
export function clampNote(value: string, max: number): string {
  const limit = Number.isFinite(max) ? Math.max(0, Math.floor(max)) : 0;
  const flat = String(value ?? '').replace(/[\r\n\u2028\u2029]+/g, ' ').replace(/^\s+/, '');
  const points = Array.from(flat);
  return points.length > limit ? points.slice(0, limit).join('') : flat;
}

export function codePoints(value: string): number {
  return Array.from(value).length;
}

export interface NoteCounter { n: number; show: boolean; full: boolean; left: number }

/** The counter appears when n ≥ max − 20 and is "full" at n = max. */
export function noteCounter(value: string, max: number): NoteCounter {
  const n = codePoints(value);
  return { n, show: n >= max - 20, full: n >= max, left: Math.max(0, max - n) };
}

const WORD_CHAR = /[\p{L}\p{N}]/u;

function isBoundary(text: string, index: number): boolean {
  if (index < 0 || index >= text.length) return true;
  // Look at the whole code point around a UTF-16 index.
  const cp = text.codePointAt(index);
  const ch = cp === undefined ? '' : String.fromCodePoint(cp);
  return !WORD_CHAR.test(ch);
}

function charBefore(text: string, index: number): number {
  if (index <= 0) return -1;
  const low = text.charCodeAt(index - 1);
  return low >= 0xdc00 && low <= 0xdfff && index >= 2 ? index - 2 : index - 1;
}

/**
 * Splits `text` into segments, marking the first whole-word, case-insensitive, non-overlapping match of each
 * highlight (in array order). Segments are in text order and concatenate to exactly `text`.
 */
export function segmentHighlights(
  text: string,
  highlights: { word: string; by: Who }[] | undefined,
): { text: string; by?: Who }[] {
  if (text === '') return [];
  const marks: { start: number; end: number; by: Who }[] = [];
  const lower = text.toLowerCase();
  // Case folding can change a string's length for a few characters; only trust indexes when it does not.
  const foldSafe = lower.length === text.length;
  for (const h of highlights ?? []) {
    const word = typeof h?.word === 'string' ? h.word : '';
    if (word.trim() === '') continue;
    const needle = foldSafe ? word.toLowerCase() : word;
    const hay = foldSafe ? lower : text;
    if (foldSafe && needle.length !== word.length) continue;
    let from = 0;
    for (;;) {
      const at = hay.indexOf(needle, from);
      if (at < 0) break;
      const end = at + needle.length;
      const bounded = isBoundary(text, charBefore(text, at)) && isBoundary(text, end);
      const overlaps = marks.some((m) => at < m.end && end > m.start);
      if (bounded && !overlaps) {
        marks.push({ start: at, end, by: h.by });
        break;
      }
      from = at + 1;
    }
  }
  marks.sort((a, b) => a.start - b.start);
  const out: { text: string; by?: Who }[] = [];
  let cursor = 0;
  for (const m of marks) {
    if (m.start > cursor) out.push({ text: text.slice(cursor, m.start) });
    out.push({ text: text.slice(m.start, m.end), by: m.by });
    cursor = m.end;
  }
  if (cursor < text.length) out.push({ text: text.slice(cursor) });
  return out;
}

/** Every distinct author across pages and highlights, in order of first appearance (by id). */
export function bookAuthors(pages: { by?: Who; highlights?: { word: string; by: Who }[] }[]): Who[] {
  const seen = new Map<string, Who>();
  for (const page of pages) {
    if (page.by && !seen.has(page.by.id)) seen.set(page.by.id, page.by);
    for (const h of page.highlights ?? []) if (h?.by && !seen.has(h.by.id)) seen.set(h.by.id, h.by);
  }
  return [...seen.values()];
}

export type AuthorMark = 'solid' | 'dotted' | 'wavy';

/** First author solid, second dotted, third and later wavy. Unknown authors read as wavy. */
export function authorMark(authors: Who[], who: Who | undefined): AuthorMark {
  const i = who ? authors.findIndex((a) => a.id === who.id) : -1;
  return i === 0 ? 'solid' : i === 1 ? 'dotted' : 'wavy';
}

/** Where a book opens: the cover (-1) unless `startPage` > 0, which is clamped to the last page. */
export function bookStart(startPage: number | undefined, pages: number): number {
  if (startPage === undefined || !Number.isFinite(startPage) || startPage <= 0 || pages <= 0) return -1;
  return Math.min(pages - 1, Math.floor(startPage));
}

const SWIPE_MIN = 48;
const TAP_SLOP = 10;
const TAP_ZONE = 0.35;

/** One finger lifted off the book: a horizontal swipe beyond 48 px, or a tap in the left / right 35%. */
export function bookGesture(g: { dx: number; dy: number; x: number; width: number }): 'next' | 'prev' | null {
  if (Math.abs(g.dx) > SWIPE_MIN && Math.abs(g.dx) > Math.abs(g.dy)) return g.dx < 0 ? 'next' : 'prev';
  if (Math.hypot(g.dx, g.dy) > TAP_SLOP || g.width <= 0) return null;
  if (g.x >= g.width * (1 - TAP_ZONE)) return 'next';
  return g.x <= g.width * TAP_ZONE ? 'prev' : null;
}

// ---- prompt card -------------------------------------------------------------------------------

export interface PromptStep { rem: number; align: 'center' | 'left' }

/** Type step by text length in code points (spec 4.4). */
export function promptStep(text: string, size: 'md' | 'lg' = 'lg'): PromptStep {
  const n = codePoints(text);
  const lg = size !== 'md';
  if (n <= 60) return { rem: lg ? 1.75 : 1.375, align: 'center' };
  if (n <= 100) return { rem: lg ? 1.5 : 1.25, align: 'left' };
  return { rem: lg ? 1.3125 : 1.125, align: 'left' };
}

// ---- session shell -----------------------------------------------------------------------------

export type StepRow =
  | { kind: 'none' }
  | { kind: 'dots'; step: number; steps: number; dots: ('done' | 'current' | 'todo')[] }
  | { kind: 'counter'; step: number; steps: number; text: string; fraction: number };

/** Dots for 2..12 steps, a counter and a bar above 12, nothing below 2. `step` is clamped; undefined → 0. */
export function stepRow(step: number | undefined, steps: number | undefined): StepRow {
  if (steps === undefined || !Number.isFinite(steps)) return { kind: 'none' };
  const total = Math.floor(steps);
  if (total < 2) return { kind: 'none' };
  const raw = step === undefined || !Number.isFinite(step) ? 0 : Math.floor(step);
  const cur = Math.min(total - 1, Math.max(0, raw));
  if (total > 12) return { kind: 'counter', step: cur, steps: total, text: `${cur + 1} / ${total}`, fraction: (cur + 1) / total };
  const dots = Array.from({ length: total }, (_, i) => (i < cur ? 'done' : i === cur ? 'current' : 'todo') as 'done' | 'current' | 'todo');
  return { kind: 'dots', step: cur, steps: total, dots };
}

// ---- identity colour ---------------------------------------------------------------------------

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

/** A 3, 4, 6 or 8 digit hex colour, or null (callers then use the `primary` token). */
export function safeColor(color: string | undefined | null): string | null {
  if (typeof color !== 'string') return null;
  const c = color.trim();
  return HEX.test(c) ? c : null;
}

function channels(hex: string): [number, number, number] {
  let h = hex.slice(1);
  if (h.length <= 4) h = h.split('').map((x) => x + x).join('');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** WCAG relative luminance, 0..1. Invalid colours count as 0 (dark). */
export function relativeLuminance(color: string): number {
  const safe = safeColor(color);
  if (!safe) return 0;
  const [r, g, b] = channels(safe).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export const DARK_INK = '#1c2b2a';
export const LIGHT_INK = '#ffffff';

/**
 * Ink for a letter on an identity-colour disc: dark ink on a light colour, else white.
 * Note: spec 4.3 says "luminance > 0.55 → dark"; this uses whichever ink gives the higher WCAG contrast
 * (crossover near 0.19), so mid-tone colours such as coral never carry white text below AA. See README.
 */
export function readableInk(color: string): string {
  const l = relativeLuminance(color);
  const dark = relativeLuminance(DARK_INK);
  const withDark = (Math.max(l, dark) + 0.05) / (Math.min(l, dark) + 0.05);
  const withLight = 1.05 / (l + 0.05);
  return withDark >= withLight ? DARK_INK : LIGHT_INK;
}

/** First grapheme of the trimmed name, upper-cased; 🦦 when the name is empty. */
export function initialOf(name: string | undefined | null): string {
  const t = (name ?? '').trim();
  if (t === '') return '🦦';
  let first: string | undefined;
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: 'grapheme' }) => { segment(s: string): Iterable<{ segment: string }> } }).Segmenter;
  if (Seg) {
    for (const s of new Seg(undefined, { granularity: 'grapheme' }).segment(t)) { first = s.segment; break; }
  }
  return (first ?? Array.from(t)[0] ?? '🦦').toUpperCase();
}

const OTTER_SIZES = [24, 32, 40, 56, 72] as const;
export type OtterKitSize = (typeof OTTER_SIZES)[number];

/** Nearest of 24, 32, 40, 56, 72; ties round up. */
export function snapOtterSize(size: number): OtterKitSize {
  let best: OtterKitSize = OTTER_SIZES[0];
  for (const s of OTTER_SIZES) {
    if (Math.abs(s - size) <= Math.abs(best - size)) best = s;
  }
  return best;
}

/** Default 40, clamped to 24..96. */
export function clampOtterSize(size: number | undefined): number {
  if (size === undefined || !Number.isFinite(size)) return 40;
  return Math.min(96, Math.max(24, Math.round(size)));
}

// ---- meter and countdown -----------------------------------------------------------------------

export interface MeterView { value: number; of: number; fraction: number; text: string; stars: 0 | 1 | 2 | 3 | null }

/** `value` clamped to 0..of; `of ≤ 0` → empty bar and "0 / 0"; non-finite numbers count as 0. */
export function meterView(value: number, of: number, stars?: number): MeterView {
  const total = Number.isFinite(of) && of > 0 ? of : 0;
  const v = Number.isFinite(value) ? Math.min(total, Math.max(0, value)) : 0;
  const s = stars === undefined || !Number.isFinite(stars) ? null : (Math.min(3, Math.max(0, Math.round(stars))) as 0 | 1 | 2 | 3);
  return { value: v, of: total, fraction: total > 0 ? v / total : 0, text: `${v} / ${total}`, stars: s };
}

export interface CountdownView { fraction: number; seconds: number; urgent: boolean }

/** f = clamp(ms / total, 0, 1) (total ≤ 0 → 0); seconds = ceil(ms / 1000), never negative; urgent at ms ≤ 5000. */
export function countdownView(ms: number, total: number): CountdownView {
  const m = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const fraction = Number.isFinite(total) && total > 0 ? Math.min(1, Math.max(0, m / total)) : 0;
  return { fraction, seconds: Math.ceil(m / 1000), urgent: m <= 5000 };
}

export const COUNTDOWN_MARKS = [30, 10, 5] as const;

/** The threshold (seconds) crossed downward between two updates; the smallest when several; else null. */
export function countdownCrossed(prevMs: number, ms: number): number | null {
  if (!Number.isFinite(prevMs) || !Number.isFinite(ms)) return null;
  let hit: number | null = null;
  for (const s of COUNTDOWN_MARKS) {
    const t = s * 1000;
    if (prevMs > t && ms <= t) hit = s;
  }
  return hit;
}

// ---- stamps, keepsakes -------------------------------------------------------------------------

export const STAMP_IDS = ['funniest', 'sweetest', 'unhinged'] as const;

export function isStampId(v: unknown): v is (typeof STAMP_IDS)[number] {
  return typeof v === 'string' && (STAMP_IDS as readonly string[]).includes(v);
}

export const KEEPSAKE_KINDS = ['doodle', 'book', 'reading', 'collage', 'ending', 'title', 'glyph', 'discovery', 'night', 'card'] as const;
export type KeepsakeKind = (typeof KEEPSAKE_KINDS)[number] | 'other';

export function keepsakeKind(kind: string): KeepsakeKind {
  return (KEEPSAKE_KINDS as readonly string[]).includes(kind) ? (kind as KeepsakeKind) : 'other';
}

/** "9+" above 9; null when there is no badge (count ≤ 1, undefined or not a number). */
export function countBadge(count: number | undefined): string | null {
  if (count === undefined || !Number.isFinite(count) || count <= 1) return null;
  return count > 9 ? '9+' : String(Math.floor(count));
}

// ---- choices -----------------------------------------------------------------------------------

export type ChoiceLayout = 'two' | 'four' | 'stack';

/** 2 → 'two', 4 → 'four', anything else → 'stack'; more than 4 options never use a grid. */
export function choiceLayout(count: number, wanted?: ChoiceLayout): ChoiceLayout {
  if (count > 4) return 'stack';
  if (wanted) return wanted;
  return count === 2 ? 'two' : count === 4 ? 'four' : 'stack';
}

/** FilterChips: the next value after tapping `id`, in `options` order, unknown ids dropped. */
export function toggleFilter<T extends string>(options: { id: T }[], value: T[], id: T, single?: boolean): T[] {
  const known = options.map((o) => o.id);
  if (!known.includes(id)) return known.filter((k) => value.includes(k));
  if (single) return value.includes(id) ? [] : [id];
  const next = new Set(value.filter((v) => known.includes(v)));
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return known.filter((k) => next.has(k));
}

// ---- copy guard --------------------------------------------------------------------------------

/** Phrases party copy never uses (spec 4.1 rule 11). */
export const BANNED_PHRASES =
  /compatib|score your relationship|\bfail(ed|ure)?\b|\blos(e|t|er)\b|\brefused\b|\boverdue\b|still waiting on|has(n't| not) answered|love language/i;

/** The overview's remaining banned words; applied to the kit's own labels only. */
export const BANNED_LABEL_WORDS = /\b(wrong|streak|should|must)\b/i;

export function hasBannedPhrase(text: string): boolean {
  return BANNED_PHRASES.test(text);
}
