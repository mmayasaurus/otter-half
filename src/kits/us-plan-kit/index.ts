// Plan Kit — the only public entry. Features import from '@/kits/us-plan-kit' and nothing deeper.
// See README.md for every export with an example.

// 3.1 shared types
export type {
  LocalDay, ClockTime, MemberId, Who, RepeatRule, Unit,
  QuickAddToken, QuickAddResult, QuickAddContext,
  SplitMode, LedgerEntryLike, Removable, EditTracked,
} from './types';

// 3.2 local days
export {
  isLocalDay, addDays, diffDays, weekdayOf, startOfWeek, daysInMonth, clampMonthDay, addMonths, localInstant,
} from './days';

// 3.3 repeats
export {
  normalizeRepeat, firstOccurrence, nextOccurrence, occurrencesBetween, completeRepeat, skipRepeat, cycleKey,
  intervalDaysOf, freshness, freshnessBand,
} from './repeat';
export { describeRepeat } from './describe';
export { RepeatPicker } from './RepeatPicker';

// 3.4 quick add
export { parseQuickAdd, resolveListHint } from './parse/quickAdd';
export { splitQuickAdd } from './parse/split';
export { QuickAddBar } from './QuickAddBar';

// 3.5 ordering
export { keyBetween, keysBetween, comparePos, sortByPos, keyAt } from './keys';

// 3.6 names
export { normalizeName, nameId } from './names';

// 3.7 document habits
export {
  liveDocs, softDelete, restore, useRecentlyRemoved, purgeRemoved,
  editPatch, patchKeepingPrev, losingEdit, useLosingEdit,
} from './docs';

// 3.8 money
export { splitShares, balanceOf, minorDigits, formatMoney, parseMoney } from './money';
