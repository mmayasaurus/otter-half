// Tide Question — the functions handed to db.update (read → fn → compare-and-set). Each returns the next
// document, or undefined to abort without writing. Pure, so every race in the spec has a unit test.
import { hasMark, pearlDayFor, resolveDay, marksFor } from './logic';
import { MAX_SWAPS } from './model';
import type { DealFields, LocalDay, TideDay } from './model';

type Stored = Partial<TideDay> | undefined;

function complete(cur: Partial<TideDay>, dayId: LocalDay): TideDay {
  return {
    ...cur, v: 1, day: dayId,
    promptId: cur.promptId ?? '', promptText: cur.promptText ?? '', form: cur.form ?? 'text', depth: cur.depth ?? 1,
    source: cur.source ?? 'pack', passed: cur.passed ?? [], answered: cur.answered ?? {}, seen: cur.seen ?? {},
    starred: cur.starred ?? {},
  };
}

/** Swap: only if the question is still the one I was looking at, nobody answered and swaps are left. */
export function swapUpdate(cur: Stored, dayId: LocalDay, expectedOldId: string, next: DealFields): TideDay | undefined {
  if (!cur || !cur.promptId) return undefined;
  const d = complete(cur, dayId);
  if (d.promptId !== expectedOldId || hasMark(d) || d.pairedAt || d.passed.length >= MAX_SWAPS) return undefined;
  if (next.promptId === d.promptId || d.passed.includes(next.promptId)) return undefined;
  return { ...d, ...next, passed: [...d.passed, d.promptId] };
}

/**
 * Fill a doc that an offline mark merge created without its deal, or repair one whose `promptId` differs from
 * the prompt its earliest answer pins. `lookup` resolves a pinned prompt id; `fallback` is a fresh deal for a
 * doc with no marks at all.
 */
export function settleUpdate(
  cur: Stored, dayId: LocalDay, lookup: (promptId: string) => DealFields | undefined, fallback: DealFields | null,
): TideDay | undefined {
  if (!cur) return undefined;
  const d = complete(cur, dayId);
  const pinned = resolveDay(d).promptId;
  if (pinned && hasMark(d)) {
    if (pinned === d.promptId && d.promptText) return undefined;
    const fields = lookup(pinned);
    if (!fields) return undefined;
    const passed = d.promptId && d.promptId !== pinned && !d.passed.includes(d.promptId) ? [...d.passed, d.promptId] : d.passed;
    return { ...d, ...fields, passed: passed.filter((p) => p !== pinned) };
  }
  if (d.promptId) return undefined;
  return fallback ? { ...d, ...fallback } : undefined;
}

/** Pairing: set once. The pearl day is claimed only if no other day doc carries it. */
export function pairUpdate(cur: Stored, dayId: LocalDay, allDays: TideDay[], at: number): TideDay | undefined {
  if (!cur || cur.pairedAt) return undefined;
  const d = complete(cur, dayId);
  if (marksFor(d).length < 2) return undefined;
  return { ...d, pairedAt: at, pearlDay: pearlDayFor(d, allDays) };
}
