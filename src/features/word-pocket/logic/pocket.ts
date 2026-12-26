// The album: finds, vouched words and what the two of you wrote about them, joined by word (spec 4.1, 4.2, 4.5).
import type { Doc } from '@/core/sdk';
import type { DeepFind, LexiconEntry, MemberId, Word } from '@/kits/word-kit';

export const MODULE = 'word-pocket';
export const NOTES = 'word-pocket.notes';
export const MARKS = 'word-pocket.marks';
export const LINE_MAX = 140;

export const KINDS = ['thing', 'doing', 'describing', 'noise'] as const;
export type Kind = (typeof KINDS)[number];

/** word-pocket.notes/<word>. Each member writes only under their own id. */
export interface PocketNote {
  word: string;
  lines?: Record<MemberId, { t: string; k?: Kind; at: number }>;
  /** now() when starred; no key means no star. */
  stars?: Record<MemberId, number>;
  /** When the word first got any meaning. Never cleared. */
  firstAt?: number;
}

/** word-pocket.marks/<id>: created once, by whichever phone gets there first. */
export interface PocketMark {
  at: number;
  by: MemberId;
}

export interface Line {
  by: MemberId;
  text: string;
  kind: Kind | null;
  at: number;
}

export interface NoteView {
  /** Newest valid line. */
  current: Line | null;
  /** The other member's line, when both have one. */
  earlier: Line | null;
  stars: { mine: boolean; theirs: boolean };
  firstAt: number | null;
}

export interface PocketWord extends NoteView {
  word: Word;
  find: DeepFind | null;
  /** Only entries whose status is 'vouched'. */
  vouched: LexiconEntry | null;
  /** The note has writes the server has not confirmed. */
  pending: boolean;
}

/** An entry of the album: a word somebody found. */
export type AlbumWord = PocketWord & { find: DeepFind };

/** What is worth keeping of what was typed: one line of at most 140 characters. '' means no line. */
export function cleanLine(raw: string): string {
  return Array.from(raw.replace(/\s+/gu, ' ').trim()).slice(0, LINE_MAX).join('').trim();
}

function readLine(note: PocketNote | null | undefined, by: MemberId | null): Line | null {
  const raw = by ? (note?.lines?.[by] as { t?: unknown; k?: unknown; at?: unknown } | undefined) : undefined;
  if (!by || !raw || typeof raw.t !== 'string' || raw.t === '') return null;
  if (typeof raw.at !== 'number' || !Number.isFinite(raw.at)) return null;
  return { by, text: raw.t, kind: KINDS.find((kind) => kind === raw.k) ?? null, at: raw.at };
}

function starred(note: PocketNote | null | undefined, by: MemberId | null): boolean {
  return by !== null && typeof note?.stars?.[by] === 'number';
}

const newer = (a: Line, b: Line): boolean => a.at > b.at || (a.at === b.at && a.by > b.by);

/** A note as `meId` sees it. Lines and stars of anyone who is not in the Raft are left out. */
export function readNote(note: PocketNote | null | undefined, meId: MemberId, partnerId: MemberId | null): NoteView {
  const mine = readLine(note, meId);
  const theirs = readLine(note, partnerId);
  const mineOnTop = mine !== null && (theirs === null || newer(mine, theirs));
  return {
    current: mineOnTop ? mine : theirs,
    earlier: mine && theirs ? (mineOnTop ? theirs : mine) : null,
    stars: { mine: starred(note, meId), theirs: starred(note, partnerId) },
    firstAt: typeof note?.firstAt === 'number' ? note.firstAt : null,
  };
}

/** A member's own line, on top or underneath. */
export function lineBy(view: NoteView, memberId: MemberId | null | undefined): Line | null {
  if (view.current && view.current.by === memberId) return view.current;
  return view.earlier && view.earlier.by === memberId ? view.earlier : null;
}

/** Whether Save has something to do: new text, a new kind, or an old line that should come back on top. */
export function canSave(view: NoteView, meId: MemberId, text: string, kind: Kind | null): boolean {
  if (cleanLine(text) === '') return false;
  const mine = lineBy(view, meId);
  return !mine || mine.text !== cleanLine(text) || mine.kind !== kind || view.current !== mine;
}

/** Every find and every vouched word. Notes about anything else are left out; the word page reads those itself. */
export function buildPocket(
  finds: readonly DeepFind[], vouched: readonly LexiconEntry[], notes: readonly Doc<PocketNote>[],
  meId: MemberId, partnerId: MemberId | null,
): Map<Word, PocketWord> {
  const noteOf = new Map(notes.map((doc) => [doc.id, doc]));
  const map = new Map<Word, PocketWord>();
  const add = (word: Word, find: DeepFind | null, entry: LexiconEntry | null): void => {
    const doc = noteOf.get(word);
    map.set(word, { word, find, vouched: entry, ...readNote(doc?.data, meId, partnerId), pending: doc?.pending ?? false });
  };
  for (const find of finds) add(find.word, find, null);
  for (const entry of vouched) if (entry.status === 'vouched') add(entry.word, map.get(entry.word)?.find ?? null, entry);
  return map;
}

export function albumOf(pocket: ReadonlyMap<Word, PocketWord>): AlbumWord[] {
  return [...pocket.values()].filter((item): item is AlbumWord => item.find !== null);
}

/** How many words have a meaning, and how many of them each member has written a line for. */
export function countLines(pocket: ReadonlyMap<Word, PocketWord>): { total: number; by: Record<MemberId, number> } {
  const by: Record<MemberId, number> = {};
  let total = 0;
  for (const { current, earlier } of pocket.values()) {
    if (current) total++;
    for (const line of [current, earlier]) if (line) by[line.by] = (by[line.by] ?? 0) + 1;
  }
  return { total, by };
}
