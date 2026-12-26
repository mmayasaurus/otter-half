// The rules of both seals, limits, swaps and the shelf (spec section 4). Pure.
import { normalizePhrase, positionsIn } from '@/kits/word-kit';
import type { SealedPhrase } from '@/kits/word-kit';
import { cipherGate } from '@/kits/word-puzzle-kit';
import type { InkMail, InkPub, InkResult, SealKind } from './types';

export const MODULE_ID = 'word-squid-ink';
export const TIDE_MARKS = 7;
export const TIDE_MIN_LETTERS = 8;
export const TIDE_MAX_LETTERS = 80;
export const CIPHER_MAX_LETTERS = 280;
export const TEXT_MAX_CHARS = 400;
export const TITLE_MAX = 40;
export const HINT_MAX = 60;
export const PAW_MAX = 80;
export const HEAD_START_MAX = 3;
export const CIPHER_EXTRA_STARTERS = 2;
export const OTTER_LETTERS_NOTE = 2;
export const OTTER_LETTERS_SOLO = 3;
/** No gift, otter letter or head start may leave fewer distinct letters hidden than this. */
export const KEEP_HIDDEN = 3;
export const IDEAS_SHOWN = 6;
export const SWAP_TIE_MS = 5_000;
export const SAVE_TIME_EVERY_MS = 15_000;
/** Until the writer picks a seal, longer notes become ciphers. */
export const AUTO_TIDE_MAX = 60;
export const GIFTS_MAX = 5;

export const ALPHABET = [...'abcdefghijklmnopqrstuvwxyz'];
export const COLL = {
  mail: `${MODULE_ID}.mail`,
  progress: `${MODULE_ID}.progress`,
  drafts: `${MODULE_ID}.drafts`,
  solo: `${MODULE_ID}.solo`,
} as const;
export const NOTES_STAT = `${MODULE_ID}.notes`;
export const askKey = (mailId: string): string => `${MODULE_ID}:ask:${mailId}`;

// ---- text ---------------------------------------------------------------------------------------------------------

/** One paragraph, single spaces, no underscores (they mean "hidden" on the paper). */
export function tidyText(raw: string): string {
  return raw.normalize('NFC').replace(/\r\n?/g, '\n').replace(/_/g, '-').replace(/\s+/g, ' ').trim();
}

export const letterCount = (text: string): number => normalizePhrase(text).letters.length;

/** Letters by how often they occur, most first, ties a to z. */
export function lettersByCount(letters: string): { letter: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const ch of letters) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  return [...counts].map(([letter, count]) => ({ letter, count })).sort((a, b) => b.count - a.count || (a.letter < b.letter ? -1 : 1));
}

export type Refusal = 'no-letters' | 'too-many-chars' | 'tide-short' | 'tide-long' | 'cipher-short' | 'cipher-long';

/** Why this seal cannot carry the (tidied) text, or null when it can. */
export function refusal(text: string, seal: SealKind): Refusal | null {
  const n = letterCount(text);
  if (n === 0) return 'no-letters';
  if (text.length > TEXT_MAX_CHARS) return 'too-many-chars';
  if (seal === 'tide') return n < TIDE_MIN_LETTERS ? 'tide-short' : n > TIDE_MAX_LETTERS ? 'tide-long' : null;
  if (!cipherGate(text).sendable) return 'cipher-short';
  return n > CIPHER_MAX_LETTERS ? 'cipher-long' : null;
}

/** What the picker shows while the writer has not touched it. */
export const autoSeal = (text: string): SealKind => (letterCount(text) > AUTO_TIDE_MAX ? 'cipher' : 'tide');

/** How many letters may be given away, and how many are by default. */
export function starterRange(text: string, seal: SealKind): { min: number; max: number } {
  if (seal === 'tide') return { min: 0, max: HEAD_START_MAX };
  const { starters } = cipherGate(text);
  return { min: starters, max: starters + CIPHER_EXTRA_STARTERS };
}

export interface TextNotices { visible: boolean; accents: boolean; foreign: boolean }

/** What the writer should know about characters that are not plain letters. */
export function textNotices(text: string): TextNotices {
  return {
    visible: /[\d\p{Extended_Pictographic}]/u.test(text),
    accents: /[a-z][\u0300-\u036f]/i.test(text.normalize('NFD')),
    foreign: /(?![a-z])\p{L}/iu.test(text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')),
  };
}

// ---- Tideline -----------------------------------------------------------------------------------------------------

const slotsOf = new WeakMap<SealedPhrase, ReadonlyMap<string, readonly number[]>>();

/** Where each letter hides, by probing. Remembered per seal: the board is drawn on every tap. */
export function letterSlots(sealed: SealedPhrase): ReadonlyMap<string, readonly number[]> {
  let slots = slotsOf.get(sealed);
  if (!slots) {
    slots = new Map(ALPHABET.map((ch) => [ch, positionsIn(sealed, ch)] as const).filter(([, at]) => at.length > 0));
    slotsOf.set(sealed, slots);
  }
  return slots;
}

export interface TideInput {
  sealed: SealedPhrase;
  shown: readonly string[];
  /** letter -> order tried */
  tries: Readonly<Record<string, number>>;
  gifts: readonly string[];
  otter: readonly string[];
}
export interface TideState {
  open: Set<string>;
  misses: string[];
  marks: number;
  hiddenLetters: number;
  /** letters showing / all letters */
  fill: number;
  status: 'playing' | 'solved' | 'lost';
}

/** Tried letters in order; two devices may have used the same number, then a to z. */
export const triesInOrder = (tries: Readonly<Record<string, number>>): string[] =>
  Object.keys(tries).sort((a, b) => tries[a] - tries[b] || (a < b ? -1 : 1));

export function tideState({ sealed, shown, tries, gifts, otter }: TideInput): TideState {
  const slots = letterSlots(sealed);
  const tried = triesInOrder(tries);
  const open = new Set([...shown, ...gifts, ...otter, ...tried].filter((ch) => slots.has(ch)));
  const misses = tried.filter((ch) => !slots.has(ch));
  let showing = 0;
  for (const ch of open) showing += slots.get(ch)?.length ?? 0;
  const hiddenLetters = slots.size - open.size;
  const marks = Math.min(TIDE_MARKS, misses.length);
  return {
    open, misses, marks, hiddenLetters,
    fill: sealed.slots.length === 0 ? 1 : showing / sealed.slots.length,
    status: hiddenLetters === 0 ? 'solved' : marks >= TIDE_MARKS ? 'lost' : 'playing',
  };
}

/** The tries after one more guess, or null when that letter is already tried or showing. */
export function guessLetter(input: TideInput, letter: string): Record<string, number> | null {
  if (!/^[a-z]$/.test(letter) || input.tries[letter] !== undefined) return null;
  const state = tideState(input);
  if (state.status !== 'playing' || state.open.has(letter)) return null;
  return { [letter]: Math.max(0, ...Object.values(input.tries)) + 1 };
}

/** The hidden letter with the most positions, ties a to z; null when too few are left to help with. */
export function otterLetter(input: TideInput): string | null {
  const { open, hiddenLetters, status } = tideState(input);
  if (status !== 'playing' || hiddenLetters < KEEP_HIDDEN) return null;
  let best: string | null = null;
  let most = 0;
  for (const [letter, at] of letterSlots(input.sealed)) {
    if (!open.has(letter) && at.length > most) [best, most] = [letter, at.length];
  }
  return best;
}

// ---- swaps --------------------------------------------------------------------------------------------------------

export const isFinished = (mail: Pick<InkMail, 'status'>): boolean => mail.status === 'solved' || mail.status === 'gave-up';
export const resultOf = (mail: Pick<InkMail, 'result'>): InkResult | null => {
  const r = mail.result as unknown as InkResult | undefined;
  return r && typeof r === 'object' && (r.seal === 'tide' || r.seal === 'cipher') ? r : null;
};

export interface Swap { id: string; first: InkMail; reply: InkMail | null }

/** Every swap by id. A reply without its first note, and later duplicates, are plain notes. */
export function findSwaps(mails: readonly InkMail[]): Map<string, Swap> {
  const swaps = new Map<string, Swap>();
  for (const mail of mails) {
    if (mail.pub.swap?.first) swaps.set(mail.pub.swap.id, { id: mail.pub.swap.id, first: mail, reply: null });
  }
  for (const mail of mails) {
    const swap = mail.pub.swap && !mail.pub.swap.first ? swaps.get(mail.pub.swap.id) : undefined;
    if (!swap || mail.from === swap.first.from) continue;
    const now = swap.reply;
    if (!now || mail.sentAt < now.sentAt || (mail.sentAt === now.sentAt && mail.id < now.id)) swap.reply = mail;
  }
  return swaps;
}

/** The answered swap this note is half of, or null. */
export function swapOf(mail: InkMail, swaps: ReadonlyMap<string, Swap>): Swap | null {
  const swap = mail.pub.swap ? swaps.get(mail.pub.swap.id) : undefined;
  return swap && swap.reply && (swap.first.id === mail.id || swap.reply.id === mail.id) ? swap : null;
}

export const swapDone = (swap: Swap): boolean => swap.reply !== null && isFinished(swap.first) && isFinished(swap.reply);

export type Verdict =
  | { kind: 'marks' | 'time'; winner: string; by: number }
  | { kind: 'finished'; winner: string }
  | { kind: 'level' }
  | { kind: 'sea' };

type Half = Pick<InkMail, 'to' | 'status' | 'result'>;

/** Who takes a swap. Every result belongs to the note's solver, `to`. Help never counts. */
export function swapVerdict(a: Half, b: Half): Verdict {
  const solvedA = a.status === 'solved';
  const solvedB = b.status === 'solved';
  if (!solvedA && !solvedB) return { kind: 'sea' };
  if (solvedA !== solvedB) return { kind: 'finished', winner: solvedA ? a.to : b.to };
  const ra = resultOf(a);
  const rb = resultOf(b);
  if (!ra || !rb) return { kind: 'level' };
  const tide = ra.seal === 'tide' && rb.seal === 'tide';
  const diff = tide ? (ra.marks ?? 0) - (rb.marks ?? 0) : ra.ms - rb.ms;
  if (tide ? diff === 0 : Math.abs(diff) <= SWAP_TIE_MS) return { kind: 'level' };
  return { kind: tide ? 'marks' : 'time', winner: diff < 0 ? a.to : b.to, by: Math.abs(diff) };
}

// ---- lists --------------------------------------------------------------------------------------------------------

/** Notes this build can play; a newer one asks for a reload instead. */
export const isKnownPub = (pub: unknown): pub is InkPub => {
  const p = pub as Partial<InkPub> | null;
  return typeof p === 'object' && p !== null && p.v === 1 && (p.seal === 'tide' || p.seal === 'cipher');
};

export type FillLevel = 'start' | 'half' | 'near';
/** Deliberately vague: this is all the writer learns before a note is finished. */
export const fillLevel = (fill: number): FillLevel => (fill < 0.35 ? 'start' : fill < 0.75 ? 'half' : 'near');

/** Lines of at most `width` characters on word boundaries, at most `max` of them, the last cut with an ellipsis. */
export function wrapLines(text: string, width = 96, max = 5): string[] {
  const lines: string[] = [];
  let line = '';
  const push = (word: string) => {
    if (line && line.length + 1 + word.length > width) {
      lines.push(line);
      line = '';
    }
    line = line ? `${line} ${word}` : word;
  };
  for (const word of text.split(' ').filter(Boolean)) {
    let rest = word;
    while (rest.length > width) {
      if (line) lines.push(line);
      line = '';
      // Never in the middle of an emoji: a lone half is not a character.
      const cut = /[\uD800-\uDBFF]/.test(rest[width - 1]) ? width - 1 : width;
      lines.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
    push(rest);
  }
  if (line) lines.push(line);
  if (lines.length <= max) return lines;
  const last = lines[max - 1];
  const cut = last.length < width ? last : last.slice(0, width - 1).replace(/[\uD800-\uDBFF]$/, '');
  return [...lines.slice(0, max - 1), `${cut.trimEnd()}…`];
}

/** The first characters of a text, for a row on the shelf. */
export function snippet(text: string, max = 40): string {
  const chars = [...text];
  return chars.length <= max ? text : `${chars.slice(0, max - 1).join('').trimEnd()}…`;
}
