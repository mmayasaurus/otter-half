// "Something's off" notes on a card. They stay on this phone.
import { get, update } from 'idb-keyval';
import { FLAGS_MAX } from '../constants';

export type FlagReason = 'wrong' | 'assumes' | 'dull';
export interface CardFlag { deckId: string; cardId: string; rev: number; why: FlagReason; at: number }

const KEY = 'party-deck-kit.flags';

/** Newest last, oldest dropped beyond the limit; the same card and reason is only noted once. */
export function withFlag(list: readonly CardFlag[], flag: CardFlag): CardFlag[] {
  if (list.some((f) => f.deckId === flag.deckId && f.cardId === flag.cardId && f.why === flag.why)) return list.slice();
  return [...list, flag].slice(-FLAGS_MAX);
}

export async function addFlag(flag: CardFlag): Promise<void> {
  try {
    await update<CardFlag[]>(KEY, (cur) => withFlag(cur ?? [], flag));
  } catch {
    // Private windows can refuse device storage. A lost content note is not worth interrupting a game for.
  }
}

export async function readFlags(): Promise<CardFlag[]> { return (await get<CardFlag[]>(KEY)) ?? []; }
