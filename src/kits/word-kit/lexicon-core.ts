// The Raft lexicon's rules as pure functions: who may do what, when, and what changed. No SDK, no clock.
import { LEXICON_WORD } from './dictionary';
import { normalizeWord } from './normalize';
import { LexiconError } from './types';
import type { AskOutcome, LexiconEntry, LexiconEvent, MemberId, Word } from './types';

export const LEXICON_LIMITS = Object.freeze({
  minLength: 2,
  maxLength: 15,
  maxPendingPerMember: 20,
  maxEntries: 2000,
  /** A declined word may be asked again after this long. */
  reaskAfterMs: 86_400_000,
} as const);

export type Entries = ReadonlyMap<Word, LexiconEntry>;

const STATUSES = new Set(['asked', 'vouched', 'declined']);

/** Reads a stored document defensively. Null when it is not a usable entry. */
export function readEntry(id: string, data: unknown): LexiconEntry | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Partial<LexiconEntry>;
  if (typeof d.status !== 'string' || !STATUSES.has(d.status) || typeof d.askedBy !== 'string') return null;
  if (!LEXICON_WORD.test(id)) return null;
  return {
    word: id,
    status: d.status,
    askedBy: d.askedBy,
    askedIn: typeof d.askedIn === 'string' ? d.askedIn : '',
    askedAt: typeof d.askedAt === 'number' ? d.askedAt : 0,
    ...(typeof d.decidedBy === 'string' ? { decidedBy: d.decidedBy } : {}),
    ...(typeof d.decidedAt === 'number' ? { decidedAt: d.decidedAt } : {}),
    asks: typeof d.asks === 'number' ? d.asks : 1,
  };
}

/** May this word be asked about right now, as far as its entry is concerned? */
export function canAskAbout(word: Word, entry: LexiconEntry | undefined, now: number): boolean {
  if (!LEXICON_WORD.test(word)) return false;
  if (!entry) return true;
  return entry.status === 'declined' && now - (entry.decidedAt ?? 0) >= LEXICON_LIMITS.reaskAfterMs;
}

/** How many asks of each member still wait for an answer. */
export function pendingByAsker(entries: Entries): Map<MemberId, number> {
  const counts = new Map<MemberId, number>();
  for (const { status, askedBy } of entries.values()) {
    if (status === 'asked') counts.set(askedBy, (counts.get(askedBy) ?? 0) + 1);
  }
  return counts;
}

export interface AskInput {
  entries: Entries;
  raw: string;
  me: MemberId;
  moduleId: string;
  now: number;
  inBase(word: Word): boolean;
}
export type AskPlan =
  | { outcome: 'asked'; entry: LexiconEntry }
  | { outcome: Exclude<AskOutcome, 'asked'> };

/** Decides what an ask does. Throws LexiconError when it is not allowed. */
export function planAsk({ entries, raw, me, moduleId, now, inBase }: AskInput): AskPlan {
  const word = normalizeWord(raw);
  if (word === null || !LEXICON_WORD.test(word)) throw new LexiconError('invalid', 'Ask about a word of 2 to 15 letters');
  if (inBase(word)) throw new LexiconError('in-dictionary', `"${word}" already counts`);
  const old = entries.get(word);
  if (old?.status === 'vouched') return { outcome: 'already-vouched' };
  if (old?.status === 'asked') return { outcome: 'already-asked' };
  if (old && !canAskAbout(word, old, now)) throw new LexiconError('cooling-off', 'Declined less than a day ago');

  const mine = pendingByAsker(entries).get(me) ?? 0;
  if (mine >= LEXICON_LIMITS.maxPendingPerMember) throw new LexiconError('too-many-pending');
  if (!old && entries.size >= LEXICON_LIMITS.maxEntries) throw new LexiconError('full');
  return {
    outcome: 'asked',
    entry: { word, status: 'asked', askedBy: me, askedIn: moduleId, askedAt: now, asks: (old?.asks ?? 0) + 1 },
  };
}

/** The entry after a decision, or null when nothing changes. Throws LexiconError when it is not allowed. */
export function planDecide(
  entry: LexiconEntry | undefined,
  status: 'vouched' | 'declined',
  me: MemberId,
  now: number,
): LexiconEntry | null {
  if (!entry) throw new LexiconError('not-found');
  if (entry.status === status) return null;
  if (entry.status === 'vouched') throw new LexiconError('invalid', 'A vouched word is removed, not declined');
  // Asked: only the other partner decides. Declined: only the partner who declined may change their mind.
  const allowed = entry.status === 'asked' ? entry.askedBy !== me : entry.decidedBy === me;
  if (!allowed) throw new LexiconError('own-ask', 'The other partner decides about this word');
  return { ...entry, status, decidedBy: me, decidedAt: now };
}

/** Throws LexiconError when this member may not remove the entry. A pending ask is withdrawn only by its asker. */
export function assertRemovable(entry: LexiconEntry, me: MemberId): void {
  if (entry.status === 'asked' && entry.askedBy !== me) {
    throw new LexiconError('invalid', 'Only the partner who asked can withdraw a pending ask');
  }
}

export type LexiconChange = Pick<LexiconEvent, 'type' | 'entry'>;

/** What happened between two states of the lexicon, one change per word. */
export function diffEntries(before: Entries, after: Entries): LexiconChange[] {
  const changes: LexiconChange[] = [];
  for (const [word, entry] of after) if (before.get(word)?.status !== entry.status) changes.push({ type: entry.status, entry });
  for (const [word, entry] of before) if (!after.has(word)) changes.push({ type: 'removed', entry });
  return changes;
}

export const newestAskFirst = (a: LexiconEntry, b: LexiconEntry): number =>
  b.askedAt - a.askedAt || (a.word < b.word ? -1 : 1);
