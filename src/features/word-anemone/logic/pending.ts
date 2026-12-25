// Words this phone has accepted but the server has not confirmed. Pure list operations; the hook stores the list.
import type { FoundDoc, Word } from '../types';

/** Oldest first, one entry per word. */
export function addPending(list: readonly FoundDoc[], find: FoundDoc): FoundDoc[] {
  if (list.some((p) => p.w === find.w)) return [...list];
  return [...list, find].sort((a, b) => a.at - b.at);
}

/** Confirmed, or claimed by the partner first: either way it stops waiting. */
export function settlePending(list: readonly FoundDoc[], word: Word): FoundDoc[] {
  return list.filter((p) => p.w !== word);
}

/** What a stored value may hold after an old build or a half-written save. */
export function readPending(value: unknown): FoundDoc[] {
  if (!Array.isArray(value)) return [];
  const ok = value.filter(
    (p): p is FoundDoc =>
      typeof p === 'object' && p !== null && typeof p.w === 'string' && typeof p.by === 'string' && typeof p.at === 'number' && typeof p.pts === 'number',
  );
  return ok.reduce<FoundDoc[]>(addPending, []);
}

/** Waiting words that nobody's confirmed document covers yet. */
export function stillWaiting(list: readonly FoundDoc[], confirmed: ReadonlySet<Word>): FoundDoc[] {
  return list.filter((p) => !confirmed.has(p.w));
}
