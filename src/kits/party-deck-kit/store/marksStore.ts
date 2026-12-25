// Hearts, "save for later" and "not for us". One document per marked card; each member merges only their own
// heart key, and nothing records who saved or retired a card.
import type { BatchOp } from '@/core/sdk';
import { memoOnList, type Db } from './db';
import { MARKS, markId } from './keys';

export interface MarkDoc {
  deck: string; card: string;
  hearts?: Record<string, true>;
  saved?: true; savedAt?: number;
  retired?: true;
}

export interface DeckMarks {
  retired: ReadonlySet<string>;
  /** Card ids in the order the marks were made. */
  saved: readonly string[];
  /** card id -> the members who hearted it. */
  hearts: ReadonlyMap<string, readonly string[]>;
}

const deckMarks = memoOnList<MarkDoc, string, DeckMarks>((docs, deckId) => {
  const retired = new Set<string>();
  const saved: { card: string; at: number }[] = [];
  const hearts = new Map<string, string[]>();
  for (const { data } of docs) {
    if (!data || data.deck !== deckId) continue;
    if (data.retired) retired.add(data.card);
    if (data.saved) saved.push({ card: data.card, at: data.savedAt ?? 0 });
    const who = Object.keys(data.hearts ?? {});
    if (who.length) hearts.set(data.card, who);
  }
  saved.sort((a, b) => (a.at - b.at) || (a.card < b.card ? -1 : 1));
  return { retired, saved: saved.map((s) => s.card), hearts };
});

export function readMarks(db: Db, deckId: string): DeckMarks { return deckMarks(db.list<MarkDoc>(MARKS), deckId); }

/** Cards every one of these members hearted. Empty until there are two of them. */
export function oursOf(marks: DeckMarks, memberIds: readonly string[]): string[] {
  if (memberIds.length < 2) return [];
  const out: string[] = [];
  for (const [card, who] of marks.hearts) if (memberIds.every((m) => who.includes(m))) out.push(card);
  return out.sort();
}

/** Ours cards over every deck of the Raft. */
export function countOurs(db: Db, memberIds: readonly string[]): number {
  if (memberIds.length < 2) return 0;
  let n = 0;
  for (const { data } of db.list<MarkDoc>(MARKS)) if (data && memberIds.every((m) => data.hearts?.[m])) n++;
  return n;
}

function markOp(deckId: string, cardId: string, patch: { [key: string]: true | number | null | Record<string, true | null> }): BatchOp {
  return { op: 'merge', coll: MARKS, id: markId(deckId, cardId), patch: { deck: deckId, card: cardId, ...patch } };
}

export const heartOp = (deckId: string, cardId: string, me: string, on: boolean): BatchOp =>
  markOp(deckId, cardId, { hearts: { [me]: on ? true : null } });
export const savedOp = (deckId: string, cardId: string, on: boolean, nowMs: number): BatchOp =>
  markOp(deckId, cardId, { saved: on ? true : null, savedAt: on ? nowMs : null });
export const retiredOp = (deckId: string, cardId: string, on: boolean): BatchOp =>
  markOp(deckId, cardId, { retired: on ? true : null });
