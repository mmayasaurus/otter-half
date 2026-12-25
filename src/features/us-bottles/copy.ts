// Words. {name} is the partner's display name, {me} mine. Nothing here counts or judges what has not been read.
export const PLACEHOLDERS = [
  "Start anywhere. 'Hi' is a fine first word.",
  'What would you say if they were right here?',
  'Something you noticed and never said…',
  'Tell them about your day, the unedited version.',
  'What made you think of them just now?',
  'A small thing they do that you would miss…',
  'Begin in the middle. They know the beginning.',
  'Describe where you are sitting. Go from there.',
  'What are you looking forward to, the two of you?',
  'One true sentence, then another.',
] as const;

export const SENT_LINES = [
  'Away it goes.', 'Corked, sealed, bobbing.', 'That one will keep.', 'Set adrift with care.',
  'The tide has it now.', 'Off round the headland.', 'Good words, safely stowed.', 'One splash, and gone.',
] as const;

export const NOT_YET_LINES = [
  "The cork's in tight. Not long now.", 'No peeking. It knows when.', 'Worth the wait, we suspect.',
  'It has a date to keep.', 'Good things drift slowly.', 'The tide is bringing it round.',
  'You could give it a gentle wobble. It will not tell.', 'Shhh. It is practising its entrance.',
] as const;

export const CAPSULE_LINES = [
  'Sealed. See you in a year.', 'Two halves, one tin.', 'A year, give or take a tide.', 'Tucked under the sand, marked on the map.',
  'Future you says thank you.', 'The barnacles have promised to guard it.', 'Safe as a clam.', 'It gets better the longer it sits.',
  'Lid down, wax on.', 'Somewhere, a year from now is looking forward to this.',
] as const;

export const BAY_CAPTIONS = { ready: 'Ready to open', whenever: 'Open when…', onTheWay: 'On its way' } as const;

/** Fills {name} and {me}. */
export function say(text: string, vars: Record<string, string | undefined>): string {
  return text.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '');
}

export function crateCaption(count: number, name: string): string {
  if (count <= 0) return 'An empty crate, full of potential.';
  if (count < 6) return `${count} tucked in. About six makes a good starter stash.`;
  return `A full crate. ${name} is well looked after.`;
}

export const PROBLEMS = {
  empty: 'Add a few words or a photo first.',
  long: 'That is a little more than fits in the bottle.',
  'no-rule': 'Choose how it should open.',
  'no-time': 'Pick a day and a time.',
  soon: "That moment's nearly here. Pick a later one, or choose Right away.",
  far: 'Five years is as far as a bottle sails for now.',
  'no-key-date': 'Pick one of your dates.',
  cond: "A few words will do: …you can't sleep",
} as const;

/** Inbox items. By rule: none of these ever carries a tag name, a condition or a word of the letter. */
export const NOTICE = {
  left: '{me} left you a bottle',
  back: '{me} sent a bottle back',
  ready: 'A bottle is ready to open',
  opened: '{me} opened one of your bottles',
  bodyNow: "It's ready to open.",
  bodyDay: "It's corked until a day they picked.",
  bodyWhen: "It's for a moment you choose.",
  bodyFrom: 'From {me}.',
  bodyOpened: 'It found its moment.',
  half: '{me} sealed their half of the Year Capsule',
  capReady: 'A capsule is ready to open',
  capNew: '{me} started a capsule',
} as const;
