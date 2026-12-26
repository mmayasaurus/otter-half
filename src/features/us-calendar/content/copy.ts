// Every line the Calendar says (spec 6.2). Plain words for the tool, a little sea air at the edges.
// Tone rules: section 6.1. A test keeps the scolding words out.

const pick = <T,>(list: readonly T[], seed: string): T => {
  let h = 7;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return list[h % list.length];
};
export { pick };

/** Quick-add examples; each one parses the way it reads. */
export const PLACEHOLDERS = [
  'fri 7pm dinner @us', 'sat picnic', 'tue 9:30 dentist @me', 'bins every thu', 'tomorrow 8pm film night', 'weekend away #someday',
] as const;

/** An empty day. */
export const FLOAT_DAYS = [
  'Nothing on. A proper float day.', 'Wide open water.', 'Free as a tide pool at noon.', 'Nothing planned. Suspiciously peaceful.',
  'An unclaimed day. Finders keepers.', 'Clear from shore to shore.', 'A day with its feet up.', 'Not a ripple on this one.',
] as const;

export const ADDED = {
  one: ['On the calendar · {when}', 'Pencilled in · {when}'],
  many: '{n} things on the calendar',
  idea: 'Into the Someday tray it goes',
} as const;

export const OUTCOME = {
  ask: ['Did {title} happen?', 'So, did {title} happen?'],
  confirm: '{name} says {title} happened',
  yes: 'Yes, it did',
  no: 'Not this time',
  moved: 'We moved it',
  agree: 'It did!',
  kept: "Lovely. It's in the scrapbook.",
  declined: "Didn't happen this time",
  newDay: 'Find it a new day',
  undo: "It didn't happen after all",
} as const;

export const TRIP = {
  before: 'Starts in {n} days',
  tomorrow: 'Starts tomorrow. Bags by the door?',
  during: 'Day {i} of {m}',
  last: 'Last day. Soak it up.',
  back: 'Back from {title}?',
  backBody: 'Pop one good moment in the scrapbook while it still smells of the sea.',
} as const;

export const SURPRISE = {
  title: "Something's planned",
  hours: 'keep {range} free',
  day: 'keep the day free',
  days: 'keep these days free',
  kept: '{name} sees: {when}, {free}',
  dress: 'dress: {dress}',
  from: 'from {name}',
  secret: 'Only you can see the details',
  today: "Today's the surprise. Reveal whenever you're ready.",
  after: 'Reveal it for the scrapbook?',
  reveal: 'Reveal now',
  revealBody: '{name} sees the whole plan straight away. This part can’t be wrapped up again.',
} as const;

export const NOTES = {
  invite: 'Tuck a note in for the day',
  inviteBody: '{name} won’t see a thing until the day itself.',
  tucked: 'Your note is tucked in. It opens on {date}.',
  waiting: '{name} tucked something in here for today.',
  past: 'Notes from past years',
  moving: 'Your note is moving with the date.',
  movingLater: 'Your note moves with the date once you are back online.',
  waits: 'The note you tucked in waits with it: put the day back within 30 days and it is there again.',
  took: 'Your note is back with you',
} as const;

export const EDITOR = {
  gone: '{name} took this off the calendar while you were typing.',
  goneBody: 'Nothing you typed is lost. Save puts it back with your changes.',
  moved: 'This day has moved while you were typing.',
  movedBody: 'Nothing you typed is lost. Save keeps it as a plan of its own.',
  putBack: 'Put it back and save',
  ownPlan: 'Save as its own plan',
} as const;

export const COPY = {
  offline: "Saved on this phone. It'll sync when you're back.",
  updated: 'Calendar updated',
  freshTitle: 'A fresh page',
  freshBody: 'Tap a day, or type something like “fri 7pm dinner @us” below.',
  agendaTitle: 'Clear water ahead',
  agendaBody: 'Nothing planned for the next two months. Fancy putting something on the horizon?',
  goneTitle: "This one's drifted off",
  goneBody: 'It may have been removed.',
  trayTitle: 'Nothing in the tray yet',
  trayBody: 'Ideas with no date live here until one of you gives them a day.',
  trayFull: 'The tray is full. Schedule or remove one first.',
  shelfTitle: 'Something to look forward to?',
  shelfBody: 'Birthdays, anniversaries, the next visit, a holiday you love. Add the days that matter to you two.',
  countdownInvite: 'Count down to something',
  reminders:
    "The Calendar has no alarm of its own. A reminder goes out once either of you has the app open at or after its time: to your inbox, "
    + "and as a banner on this screen. For anything you truly can't miss, set a phone alarm as well.",
} as const;

/** Fills {name} style slots. */
export const fill = (line: string, slots: Record<string, string | number>): string =>
  line.replace(/\{(\w+)\}/g, (whole, key: string) => (key in slots ? String(slots[key]) : whole));

export const remindLabel = (minutes: number, allDay: boolean): string => {
  if (allDay) return minutes === 0 ? 'On the day' : minutes === 1440 ? 'The day before' : minutes === 10080 ? 'A week before' : `${Math.round(minutes / 1440)} days before`;
  if (minutes === 0) return 'At the start';
  if (minutes < 60) return `${minutes} min before`;
  if (minutes < 1440) return minutes === 60 ? '1 hour before' : `${Math.round(minutes / 60)} hours before`;
  if (minutes === 10080) return 'A week before';
  return minutes === 1440 ? '1 day before' : `${Math.round(minutes / 1440)} days before`;
};
