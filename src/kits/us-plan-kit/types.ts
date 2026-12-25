// Plan Kit — shared types. Pure declarations: no imports, no runtime code.

/** A calendar day on the device, 'YYYY-MM-DD' — identical to `day.today()` from `@/core/services`. */
export type LocalDay = string;
/** 24-hour wall-clock time 'HH:mm', no zone. */
export type ClockTime = string;
export type MemberId = string;
/** Structurally identical to us-common-kit's `Who`; there is no import between kits. */
export type Who = MemberId | 'both';

export type RepeatRule =
  | {
      mode: 'schedule';
      every: number;
      unit: 'day' | 'week' | 'month' | 'year';
      /** unit 'week' only: 0 = Sun … 6 = Sat, sorted, unique, 1–7 entries */
      weekdays?: number[];
      /** unit 'month' only: 1–31, or the last day of each month */
      monthDay?: number | 'last';
      /** the grid's origin; the first occurrence is on or after it */
      anchor: LocalDay;
      /** inclusive last possible occurrence */
      until?: LocalDay;
    }
  | { mode: 'after-done'; every: number; unit: 'day' | 'week' | 'month' };

export type ScheduleRule = Extract<RepeatRule, { mode: 'schedule' }>;
export type AfterDoneRule = Extract<RepeatRule, { mode: 'after-done' }>;

export type Unit =
  | 'g' | 'kg' | 'oz' | 'lb' | 'ml' | 'l' | 'tsp' | 'tbsp' | 'cup' | 'pint' | 'pack' | 'can'
  | 'jar' | 'bottle' | 'bag' | 'box' | 'bunch' | 'dozen' | 'loaf' | 'slice' | 'piece';

export type QuickAddKind = 'qty' | 'day' | 'time' | 'repeat' | 'who' | 'list' | 'note';

export interface QuickAddToken {
  kind: QuickAddKind;
  /** UTF-16 offsets into the parsed string, end exclusive */
  start: number;
  end: number;
  /** input.slice(start, end) */
  text: string;
}

export interface QuickAddResult {
  /** the string that was parsed (one piece) */
  raw: string;
  /** raw minus all tokens, tidied; may be '' while the user is still typing */
  title: string;
  qty?: number;
  unit?: Unit;
  day?: LocalDay;
  time?: ClockTime;
  /** duration in minutes, only from a time range in event mode */
  minutes?: number;
  repeat?: RepeatRule;
  who?: Who;
  listHint?: string;
  note?: string;
  /** sorted by start, never overlapping, at most one per kind */
  tokens: QuickAddToken[];
}

export interface QuickAddContext {
  today: LocalDay;
  me: MemberId;
  partner: MemberId | null;
  mode: 'item' | 'todo' | 'event';
  weekStartsOn: 0 | 1;
  /** display names, so '@sam' works */
  names?: { me: string; partner?: string };
  /** lets a bare time that has already passed roll to tomorrow */
  nowTime?: ClockTime;
  /** lower-cased token texts the user marked "just text" */
  literal?: string[];
}

export type SplitMode = 'even' | 'usual' | 'all-payer' | 'all-other' | 'exact' | 'treat';

export interface LedgerEntryLike {
  paidBy: MemberId;
  otherShare: number;
  kind: 'expense' | 'payment' | 'even-out';
}

export interface Removable {
  deletedAt?: number;
  deletedBy?: MemberId;
}

export interface EditTracked {
  /** by field, by member */
  edits?: Record<string, Record<MemberId, { text: string; base: string | null; at: number }>>;
  /** by field */
  editsSeen?: Record<string, number>;
}
