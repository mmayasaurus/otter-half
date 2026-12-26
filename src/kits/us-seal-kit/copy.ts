// Every line the kit shows (spec 6.1, 6.3). Original, gender-neutral, short. The art is a "clam"; the word for
// the common currency is deliberately never used here. `{name}` is the partner's display name, `{day}` a date.
import { cyrb53 } from './ids';

export type PairSlot =
  | 'waiting' // mine sealed, theirs not yet
  | 'theirsWaiting' // theirs sealed, mine not
  | 'bothIn' // both sealed, ready for the ceremony
  | 'sentAhead' // reader: the partner released theirs early
  | 'letter' // reader: the partner's part lapsed over as a letter
  | 'authorReleased' // author: I sent mine ahead
  | 'authorLapsed' // author: mine lapsed over
  | 'lapseHint'
  | 'theyRemoved'
  | 'iRemoved'
  | 'sync'
  | 'rule' // an 'at' pair that has not reached its time
  | 'authorRule' // author: the time has come, theirs never did
  | 'ruleOpen' // reader: the time has come, and I never added mine
  | 'lateAnswer' // I deleted mine, and they answered after that
  | 'empty';

export const PAIR_LINES: Record<PairSlot, string[]> = {
  waiting: [
    'Saved for when they surface.',
    "Tucked in your clam. It'll keep.",
    'Yours is safe. No rush on theirs.',
    'Sealed and bobbing. It opens when theirs lands.',
    'Knotted up tight. The tide will bring theirs.',
    'All tucked in. Go do something nice; this will wait.',
  ],
  theirsWaiting: [
    '{name} left something in theirs. Add yours and both open.',
    "There's one waiting on the other side. Whenever you like.",
    "{name}'s clam is closed and glowing. Yours opens it.",
    'One in, one to go. Take your time with yours.',
  ],
  bothIn: [
    'Both in. Ready when you are.',
    'Two clams, one tap.',
    'Yours and theirs, side by side. Open whenever you like.',
  ],
  sentAhead: [
    '{name} sent theirs ahead. Read it any time; no need to match it.',
    "{name} didn't want you to wait. It's open for you now.",
    "This one came early, from {name}. Answer if you'd like to.",
  ],
  letter: [
    "The tide stayed out, so {name}'s drifted over as a letter.",
    "{name}'s floated across by itself. It reads fine as a letter.",
    "A letter from {name}, washed in while things were busy.",
  ],
  authorReleased: [
    'Sent ahead.',
    'Sent ahead. They can read yours whenever they surface.',
    'Yours is open on their side now.',
  ],
  authorLapsed: [
    'Yours has drifted over as a letter.',
    'The tide carried yours across as a letter.',
    'Yours went over by itself, as a letter.',
  ],
  lapseHint: ["If theirs doesn't arrive, yours drifts over as a letter {on}."],
  theyRemoved: ['{name} took theirs back.'],
  iRemoved: ['Removed for both of you.'],
  sync: ["This opens as soon as you're back in range."],
  rule: ['Sealed until {day}. It opens for you both then.'],
  authorRule: ['The day came. Yours is open for {name} now.', 'Yours is open on their side now, right on time.'],
  ruleOpen: ["It's time. {name}'s is open for you.", "The day came round, and {name}'s is open."],
  lateAnswer: ["{name} answered. It's here when you want it.", "{name} left you something after all. Read it whenever you like."],
  empty: ['Two clams, waiting. Tuck yours in whenever you like.'],
};

/** One plain line per slot, for Raft Check topics: no jokes, no exclamation marks. */
export const PAIR_LINES_QUIET: Record<PairSlot, string> = {
  waiting: 'Saved. It opens when both are in.',
  theirsWaiting: '{name} has added theirs. Add yours and both open.',
  bothIn: 'Both are in. Open when you are ready.',
  sentAhead: '{name} sent theirs ahead. You can read it now.',
  letter: "{name}'s has come over as a letter.",
  authorReleased: 'Sent ahead.',
  authorLapsed: 'Yours has gone over as a letter.',
  lapseHint: 'If theirs does not arrive, yours goes over as a letter {on}.',
  theyRemoved: '{name} took theirs back.',
  iRemoved: 'Removed for both of you.',
  sync: 'This opens once you are back in range.',
  rule: 'Sealed until {day}.',
  authorRule: 'Yours is open for {name} now.',
  ruleOpen: "{name}'s is open. You can read it now.",
  lateAnswer: '{name} has answered. You can read it when you want to.',
  empty: 'Nothing sealed yet.',
};

export function fill(line: string, vars: Record<string, string | undefined>): string {
  return line.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

/** A stable line for a slot: the same pair always shows the same variant. */
export function pairLine(slot: PairSlot, seed: string | number, vars: Record<string, string | undefined> = {}, quiet = false): string {
  if (quiet) return fill(PAIR_LINES_QUIET[slot], vars);
  const bank = PAIR_LINES[slot];
  return fill(bank[cyrb53(String(seed)) % bank.length] ?? bank[0] ?? '', vars);
}

export const TEASER_PLACEHOLDERS = ['soup', 'Lisbon', 'maybe', 'finally', 'blue', 'you', 'oops', 'Tuesday'];
export const TEASER_HELP = 'One word they can see before it opens. Optional.';
export const TEASER_LABEL = 'Teaser word';

export const PAIR_ACTIONS = {
  open: 'Open together',
  openLetter: 'Read it',
  sendNow: 'Send mine now',
  edit: 'Edit',
  unsend: 'Unsend',
  remove: 'Delete for both',
  wave: 'Send a wave',
  sealedWord: 'Sealed',
  removeTitle: 'Delete yours for both of you?',
  removeBody: "It disappears from both phones and can't be brought back. Theirs stays.",
  removeConfirm: 'Delete it',
  sendNowTitle: 'Send yours ahead?',
  sendNowBody: "They can read it straight away, without adding theirs. After that it can't be edited or unsent.",
  sendNowConfirm: 'Send it ahead',
  keep: 'Keep it',
  notYet: 'Not yet',
  unsent: 'Unsent. Your words are back in your draft.',
} as const;

/** Text equivalents for the polite live region of SealedPairView (spec 9). */
export const PAIR_SPOKEN = {
  empty: 'Nothing is sealed yet.',
  mineOnly: 'Yours is sealed. {name} has not added theirs yet.',
  mineOnlyRule: 'Yours is sealed. It opens {on}.',
  mineRuleOpen: 'The time has come. {name} can read yours now.',
  mineReleased: 'Yours is sent ahead. {name} can read it now.',
  mineLapsed: 'Yours has gone over to {name} as a letter.',
  theirsOnly: '{name} has sealed theirs. Add yours and both open.',
  theirsOnlyRule: '{name} has sealed theirs. It opens {on}.',
  theirsAhead: '{name} sent theirs ahead. You can read it now.',
  theirsRuleOpen: "{name}'s is open. You can read it now.",
  lateAnswer: 'You removed yours. {name} has answered, and you can read it now.',
  theirsLetter: '{name} has left you a letter. You can read it now.',
  theirsWaitingSync: '{name} has something for you. It opens as soon as you are back in range.',
  bothWaitingSync: 'Both are in. This opens as soon as you are back in range.',
  bothWaitingRule: 'Both are sealed. They open {on}.',
  both: 'Both are in. Open together.',
  revealed: 'Both are open.',
  theyRemoved: '{name} took theirs back.',
  iRemoved: 'You removed yours for both of you.',
} as const;

// ------------------------------------------------------------------------------------------------ envelopes

export const ENVELOPE_COPY = {
  openButton: { bottle: 'Pull the cork', letter: 'Break the seal', capsule: 'Lift the lid' },
  lookName: { bottle: 'Bottle', letter: 'Letter', capsule: 'Capsule' },
  tellSwitch: 'Let {name} know I opened this',
  tellHelpOn: "They'll see the day you opened it.",
  tellHelpOff: 'They only ever see "Delivered". You can tell them later.',
  tellNow: 'Tell them now',
  toldToast: 'They know you opened it.',
  didItHappen: 'Did it happen?',
  markDoneBody: "Mark '{title}' as done and open this?",
  markDoneConfirm: 'It happened',
  notYet: 'Not yet',
  sealedFor: 'Sealed for {name}',
  delivered: 'Delivered',
  opened: 'Opened {day}',
  toHandOver: 'Yours to hand over',
  handedOver: 'Handed over',
  open: 'Open',
  readAgain: 'Read again',
  sealedWord: 'Sealed',
  from: 'from {name}',
  closedTitle: 'Still sealed',
  gone: 'This one has been taken back.',
  yourOwn: 'You sealed this one. It opens on their side.',
} as const;

export const SWIPE_COPY = {
  yes: 'Yes',
  no: 'Not this one',
  later: 'Later',
  hint: 'Swipe, or use the buttons.',
  empty: "That's the whole pile. Nice work.",
  undo: 'Undo',
  position: 'Card {n} of {total}: {name}',
  voted: { yes: 'Yes to {name}.', no: 'Not {name}.', later: '{name} saved for later.' },
  next: 'Next: {name}.',
  last: 'That was the last card.',
  onlyOne: "{name} stays: it's the only one left.",
  again: 'This one came round again.',
  undone: '{name} is back on top.',
} as const;

// ------------------------------------------------------------------------------------ tray and talk-later

export const TRAY_COPY = {
  group: 'Reply to {name}',
  askMore: 'Ask a little more',
  replies: 'Or just say',
  kind: { understand: 'I understand', validate: 'That makes sense', care: "I'm here" },
  shuffle: 'Other words',
  ownWords: 'In my own words',
  sent: 'Sent',
  undo: 'Undo',
  undone: 'Taken back.',
  replied: 'You replied',
  sayMore: 'Say more',
  noPartner: 'Your reply will be waiting when they join.',
} as const;

export const TALK_COPY = {
  save: 'Save to talk about',
  saveShort: 'Talk later',
  inPerson: 'For in person',
  raftCheck: 'For our Raft Check',
  savedInPerson: 'Saved for in person.',
  savedRaftCheck: 'Saved for your next Raft Check.',
  already: 'Already saved.',
  sheetTitle: 'To talk about',
  segInPerson: 'In person',
  segRaftCheck: 'Raft Check',
  talked: 'Talked about it',
  talkedGroup: 'Talked about',
  move: { 'in-person': 'Move to in person', 'raft-check': 'Move to Raft Check' },
  remove: 'Remove',
  more: 'More for "{text}"',
  savedBy: 'Saved by {name}',
  emptyTitle: 'Nothing saved.',
  emptyBody: 'When something deserves a real conversation, park it here.',
} as const;
