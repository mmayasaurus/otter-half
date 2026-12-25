// Every word the add bar and the repeat picker say. English only in v1; a later locale pack replaces this file
// together with parse/lexicon.ts.
import type { QuickAddContext, QuickAddKind } from './types';

/** One line is picked at random per mount: a friend showing a shortcut. Each one parses the way it reads. */
export const PLACEHOLDERS: Readonly<Record<QuickAddContext['mode'], readonly string[]>> = {
  item: ['oat milk', '2 lemons', 'coffee beans (the good ones)', 'tomatoes x4 @us', '500g pasta', 'soap, sponges, bin bags'],
  todo: [
    'bins every thu', 'call the vet tomorrow', 'sheets every 2 weeks after done', 'book flights by fri', 'fix the wobbly shelf @me',
    'water the ferns every other day',
  ],
  event: [
    'fri 7pm dinner', 'sat 10am-12pm market', 'movie night every other fri', 'picnic this weekend @us', 'dentist 12 mar 9:30',
    'long walk sunday 2pm',
  ],
};

export const GHOST_LABELS: Readonly<Record<QuickAddKind, string>> = {
  qty: 'Add a quantity', day: 'Pick a day', time: 'Pick a time', repeat: 'Make it repeat', who: 'Whose is it?',
  list: 'Choose a list', note: 'Add a note',
};

/** The short words shown on the dashed buttons; the full name above is what a screen reader hears. */
export const GHOST_SHORT: Readonly<Record<QuickAddKind, string>> = {
  qty: 'How many', day: 'Day', time: 'Time', repeat: 'Repeat', who: 'Who', list: 'List', note: 'Note',
};

export const EDITOR_TITLES: Readonly<Record<QuickAddKind, string>> = {
  qty: 'How many?', day: 'Which day?', time: 'What time?', repeat: 'How often?', who: 'Whose is it?', list: 'Which list?', note: 'A little note',
};

export const BAR = {
  label: 'Add',
  addButton: 'Add',
  done: 'Done',
  justText: 'Just text',
  remove: 'Remove',
  today: 'Today',
  tomorrow: 'Tomorrow',
  thisWeekend: 'This weekend',
  nextWeek: 'Next week',
  otherDay: 'Another day',
  starts: 'Starts',
  ends: 'Ends',
  quantity: 'Quantity',
  noUnit: 'none',
  units: 'Unit',
  note: 'Note',
  me: 'me',
  us: 'us',
  suggestions: 'Suggestions',
  details: 'Details',
  adds: (n: number) => `Adds ${n} things`,
  addAllTitle: (n: number) => `Add all ${n}?`,
  addAll: 'Add all',
  notNow: 'Not now',
  bigHaul: "That's a big haul. The first 100 are in.",
  failed: "That didn't go in. It's still in the box.",
  spoken: {
    qty: (label: string) => `Quantity ${label}`,
    day: (label: string) => `Day: ${label}`,
    time: (label: string) => `Time: ${label}`,
    repeat: (label: string) => `Repeats ${label}`,
    who: (label: string) => `For ${label}`,
    list: (label: string) => `List: ${label}`,
    note: (label: string) => `Note: ${label}`,
    me: 'you',
    us: 'both of you',
  },
  to: (start: string, end: string) => `${start} to ${end}`,
  change: (spoken: string) => `${spoken}. Change`,
} as const;

export const PICKER = {
  presets: {
    none: "Doesn't repeat", day: 'Every day', week: 'Every week', week2: 'Every 2 weeks', month: 'Every month', year: 'Every year',
    custom: 'Custom',
  },
  presetsLabel: 'How often',
  every: 'Every',
  unit: 'Unit',
  units: { day: 'Day', week: 'Week', month: 'Month', year: 'Year' },
  weekdays: 'On these days',
  onDay: 'On day',
  lastDay: 'Last day',
  monthMode: 'Which day of the month',
  shortMonths: 'Shorter months use their last day.',
  yearLine: (date: string) => `On ${date}`,
  countFrom: 'Count from',
  calendar: 'The calendar',
  calendarHelp: 'Bin day stays bin day.',
  lastDone: 'When it was last done',
  lastDoneHelp: 'Good for things like watering plants.',
  ends: 'Ends',
  never: 'Never',
  onDate: 'On a date',
  endDate: 'Last possible day',
  endTooEarly: 'Pick a day on or after the first one.',
  next: 'Next:',
  nextAfterDone: (every: number, unit: string) => `Next one lands ${every} ${unit}${every === 1 ? '' : 's'} after you tick it.`,
} as const;
