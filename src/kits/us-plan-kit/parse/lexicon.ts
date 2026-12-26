// Every word the quick-add parser and `describeRepeat` know, as data. English only in v1; a later locale pack
// replaces this file and copy.ts. No logic here.
import type { Unit } from '../types';

/** Index = weekday number, 0 = Sunday. */
export const WEEKDAY_ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
/** Index = month − 1. */
export const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
export const MONTH_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November',
  'December',
] as const;

/** Short weekday forms: guarded, they count only in the positions listed in the spec. */
export const WEEKDAY_SHORT: Readonly<Record<string, number>> = {
  sun: 0, mon: 1, tue: 2, tues: 2, wed: 3, weds: 3, thu: 4, thur: 4, thurs: 4, fri: 5, sat: 6,
};
/** Full weekday names: count anywhere. */
export const WEEKDAY_FULL: Readonly<Record<string, number>> = {
  sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6,
};

/** Month words → month number 1–12 (short, `sept`, long). */
export const MONTHS: Readonly<Record<string, number>> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6,
  jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11,
  dec: 12, december: 12,
};

/** A short weekday form is never a day when one of these follows it. */
export const BLOCKED_AFTER_WEEKDAY: Readonly<Record<string, readonly string[]>> = {
  sun: [
    'cream', 'screen', 'block', 'hat', 'glasses', 'flower', 'flowers', 'dried', 'lotion', 'tan', 'lounger', 'roof',
    'room', 'burn', 'shade', 'dress',
  ],
  sat: ['nav', 'down', 'phone'],
  mon: ['ami', 'cheri'],
};

/** Words a short weekday form may directly follow to count as a day. */
export const WEEKDAY_LEADERS: readonly string[] = ['on', 'by', 'due', 'this', 'next', 'every'];

/** "last weekend", "past friday": days gone by are not plans, so the word after one of these is no day. */
export const PAST_LEADERS: readonly string[] = ['last', 'past', 'previous'];
/** "friday 12th birthday party": with one of these behind it the number counts something else, not the date. */
export const BLOCKED_AFTER_ORDINAL: readonly string[] = [
  'birthday', 'anniversary', 'floor', 'street', 'avenue', 'grade', 'place', 'round', 'time',
];

/** Words absorbed into a day token when they directly precede it ('due on' and 'due by' work as pairs). */
export const DAY_ABSORBERS: readonly string[] = ['on', 'by', 'due'];
/** Words absorbed into a time token when they directly precede it. */
export const TIME_ABSORBERS: readonly string[] = ['at', 'by', 'from'];

export const DAY_WORDS: Readonly<Record<string, number>> = { today: 0, tonight: 0, tomorrow: 1, tmrw: 1, tmr: 1 };
export const TIME_WORDS: Readonly<Record<string, string>> = { noon: '12:00', midday: '12:00', midnight: '00:00' };
/** A time word counts only as the last word, or directly after one of these. */
export const TIME_WORD_LEADERS: readonly string[] = ['at', 'by'];

export type RepeatUnit = 'day' | 'week' | 'month' | 'year';

/** One-word repeat forms. */
export const REPEAT_WORDS: Readonly<Record<string, { every: number; unit: RepeatUnit }>> = {
  daily: { every: 1, unit: 'day' },
  weekly: { every: 1, unit: 'week' },
  fortnightly: { every: 2, unit: 'week' },
  biweekly: { every: 2, unit: 'week' },
  monthly: { every: 1, unit: 'month' },
  quarterly: { every: 3, unit: 'month' },
  yearly: { every: 1, unit: 'year' },
  annually: { every: 1, unit: 'year' },
};

export const REPEAT_UNIT_WORDS: Readonly<Record<string, RepeatUnit>> = {
  day: 'day', days: 'day', week: 'week', weeks: 'week', month: 'month', months: 'month', year: 'year', years: 'year',
};

/** The tail of an after-done phrase, as word sequences following "after". */
export const AFTER_DONE_TAILS: readonly (readonly string[])[] = [
  ['done'], ["it's", 'done'], ['it’s', 'done'], ['its', 'done'], ['doing'], ['completion'],
];
export const UNTIL_WORDS: readonly string[] = ['until', 'till', 'til'];
/** Separators allowed between weekdays in a list, as words of their own. */
export const WEEKDAY_SEPARATORS: readonly string[] = [',', '&', 'and', '/', '+'];

export const WHO_ME: readonly string[] = ['me', 'i', 'mine', 'myself'];
export const WHO_PARTNER: readonly string[] = ['them', 'you', 'partner', 'yours', 'theirs'];
export const WHO_BOTH: readonly string[] = ['us', 'both', 'we', 'ours'];

/** Unit words → canonical unit. `plural` marks the plural form of a container or count unit. */
export const UNIT_WORDS: Readonly<Record<string, { unit: Unit; plural?: boolean }>> = {
  g: { unit: 'g' }, gr: { unit: 'g' }, gram: { unit: 'g' }, grams: { unit: 'g' },
  kg: { unit: 'kg' }, kgs: { unit: 'kg' }, kilo: { unit: 'kg' }, kilos: { unit: 'kg' },
  oz: { unit: 'oz' },
  lb: { unit: 'lb' }, lbs: { unit: 'lb' }, pound: { unit: 'lb' }, pounds: { unit: 'lb' },
  ml: { unit: 'ml' },
  l: { unit: 'l' }, liter: { unit: 'l' }, liters: { unit: 'l' }, litre: { unit: 'l' }, litres: { unit: 'l' },
  tsp: { unit: 'tsp' },
  tbsp: { unit: 'tbsp' },
  cup: { unit: 'cup' }, cups: { unit: 'cup', plural: true },
  pint: { unit: 'pint' }, pints: { unit: 'pint', plural: true },
  pack: { unit: 'pack' }, packs: { unit: 'pack', plural: true }, pkt: { unit: 'pack' },
  packet: { unit: 'pack' }, packets: { unit: 'pack', plural: true },
  can: { unit: 'can' }, cans: { unit: 'can', plural: true }, tin: { unit: 'can' }, tins: { unit: 'can', plural: true },
  jar: { unit: 'jar' }, jars: { unit: 'jar', plural: true },
  bottle: { unit: 'bottle' }, bottles: { unit: 'bottle', plural: true },
  bag: { unit: 'bag' }, bags: { unit: 'bag', plural: true },
  box: { unit: 'box' }, boxes: { unit: 'box', plural: true },
  bunch: { unit: 'bunch' }, bunches: { unit: 'bunch', plural: true },
  dozen: { unit: 'dozen', plural: true },
  loaf: { unit: 'loaf' }, loaves: { unit: 'loaf', plural: true },
  slice: { unit: 'slice' }, slices: { unit: 'slice', plural: true },
  piece: { unit: 'piece' }, pieces: { unit: 'piece', plural: true }, pc: { unit: 'piece' },
  pcs: { unit: 'piece', plural: true },
};

/** Measurement units are always units; the rest need "of" or a plural with a number above 1. */
export const MEASURE_UNITS: readonly Unit[] = ['g', 'kg', 'oz', 'lb', 'ml', 'l', 'tsp', 'tbsp'];

/** A leading number followed by one of these is part of the name, not a quantity ("5 spice powder"). */
export const BLOCKED_AFTER_NUMBER: readonly string[] = [
  'up', 'spice', 'bean', 'cheese', 'grain', 'layer', 'ply', 'in', 'minute', 'min', 'hour', 'step', 'way',
];
