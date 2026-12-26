// Every word on the screens that is not part of a tale (spec 6.6).
import { seeded } from '@/kits/party-play-kit';
import type { DeepPartial, StageLabels } from '@/kits/party-stage-kit';
import type { How, Seat, TextSize } from './types';
import type { OpenStatus } from './logic/shelf';

export const TITLE = 'Driftwood Tales';

export const LABELS: DeepPartial<StageLabels> = {
  exit: 'Close the book for now',
  sealNotReady: 'Pick one to seal it',
  bubble: { mine: 'Your vote is sealed', both: 'Both votes are in' },
  book: { by: (name) => `What ${name} saw`, end: 'The end' },
  talking: { title: "Tap when you're back", resume: "We're back" },
};

export const OPEN_LINE: Record<OpenStatus, string> = {
  last: 'The last pages are in.',
  new: 'New pages for you.',
  vote: 'A sealed vote is floating. Add yours.',
  carry: 'Carry on reading.',
  asleep: 'Your vote is in. The tale is napping.',
};

export const LOBBY = {
  open: 'Open tales',
  shelf: "Tonight's shelf",
  pick: 'Pick this one tonight',
  endings: 'Endings you found',
  seeShelf: 'See the shelf',
  noEndings: 'No endings yet. Every tale has a few.',
  stuck: 'The shelf is stuck. Give it another tug.',
  tug: 'Tug again',
  resting: 'These tales are resting. Try again another evening.',
  how: 'How it works',
  solo: 'With Barnacle. Only you see this one.',
  options: (tale: string): string => `Options for ${tale}`,
};

export const RULES = [
  'Read to the fork. Vote in secret.',
  'Agree, and on you go.',
  'Split, and you may find a third way. If not, the tide decides, then changes sides.',
  'Sometimes you each see half. Tell each other.',
  'Every tale has a few endings. There is no bad one.',
];

export const TALE = {
  together: 'Read together',
  carryOn: 'Carry on',
  barnacle: 'Read with Barnacle',
  barnacleOn: 'Carry on with Barnacle',
  afresh: 'Start afresh with Barnacle',
  full: 'Three tales are open already.',
  openOne: 'Open one of them',
  endings: 'Endings',
  notFound: 'Not found yet',
  more: 'More',
  mine: 'Found with Barnacle',
  onlyYou: 'Only you see these',
  mapLater: 'The map draws itself as you go.',
  resting: 'This tale is resting. On to another.',
  stale: 'This tale arrives with the next app update.',
  toShelf: 'Back to the shelf',
  toTale: 'See this tale',
  startStuck: "That didn't float. Give it another go in a moment.",
};

export const FIRST = {
  title: 'Just you and Barnacle?',
  text: "You two haven't read this one yet. Keep it for the two of you, or read it now?",
  keep: 'Keep it',
  read: 'Read it now',
};

export const PUT_BACK = {
  action: 'Put it back on the shelf',
  title: 'Put this tale back?',
  text: 'Your place in it goes too. You can start it afresh any time.',
  yes: 'Put it back',
  no: 'Keep it open',
  done: 'That tale is back on the shelf.',
  gone: 'This one is back on the shelf. Start it afresh any time.',
};

export const READER = {
  turn: 'Turn the page',
  readOn: 'Read on',
  known: 'We know this bit',
  menu: 'Book options',
  soFar: 'Story so far',
  soFarEmpty: 'You are at the very beginning.',
  size: 'Text size',
  stuck: 'This page is stuck together.',
  unstick: 'Try again',
  ask: 'What do you two do?',
  easy: 'Happy either way',
  sealVote: 'Seal my vote',
  changeVote: 'Change my vote',
  passOn: 'Pass it on',
  changeLine: 'Change my line',
  pickFirst: 'Pick one to seal it',
  sayFirst: 'Pick a way to tell it',
  onlyYou: 'Only on your phone',
  told: 'I told them',
  toldHint: 'Out loud, or on a call',
  own: 'Write your own',
  ownLabel: 'What you saw, in your words',
  waiting: 'Sealed. The next page turns when both votes are in.',
  waitingSplit: "Sealed. The next page turns when you've both told your half.",
  offline: 'Sealed on this phone. It will float off when you are back online.',
  another: 'Start another tale',
  anotherHint: 'Up to three open at once',
  withBarnacle: 'Read one with Barnacle',
  reread: 'Reread the story so far',
  browse: 'Browse the endings',
  later: 'Keep it for later',
  tooLate: 'Both votes are in, so this one stays.',
  noSignal: 'That needs a signal. Your vote is safe as it is.',
};

export const LANTERN = {
  light: 'Light it',
  join: 'Read together',
  on: 'Read by lantern',
  off: 'Put the lantern out',
  alone: "Lantern's lit. Reading ahead is fine too.",
  out: 'Reading at your own pace now.',
  halves: 'Your half is only on your phone.',
  aloud: 'Take turns reading aloud',
};

export const ENDING = {
  eyebrow: 'An ending',
  fresh: 'A new one for the shelf',
  queueFull: 'There are plenty of stories owed already. Tell one first.',
  notSaved: "That didn't float. Give it another go in a moment.",
  again: "You've been here before. Still good.",
  asBook: 'Read it as a book',
  toShelf: 'Back to the shelf',
  toMoonpath: 'Back to Moonpath',
  withBarnacle: 'Found with Barnacle',
};

export const SHELF = {
  title: 'Endings',
  ours: 'Ours',
  mine: 'Mine with Barnacle',
  emptyTitle: 'No endings yet',
  empty: 'Every tale has a few. Go and find a silly one.',
  pick: 'Pick a tale',
  book: 'Read the book',
  again: 'Read this tale again',
};

export const MAP = {
  title: 'The map so far',
  thirdWay: "There's a stream here you only find by disagreeing.",
  allFound: 'Every ending found. The tide can rest.',
  unknown: 'Not found yet',
};

export const GO = {
  opening: 'Finding your page.',
  nothing: 'No tale is up for tonight. On to the next thing.',
  skip: 'Skip this one',
};

export const SIZES: { value: TextSize; label: string }[] = [
  { value: 's', label: 'Small' }, { value: 'm', label: 'Medium' }, { value: 'l', label: 'Large' },
];

export const SYNC_LINES = [
  'In sync. On you go.',
  'Same thought, same second.',
  'One brain, four paws each.',
  'You said it. You both said it.',
  'Not a ripple between you.',
  'Two votes, one direction.',
  "That's a yes from both ends of the raft.",
  'The tide has nothing to do here.',
];

export interface Told { how: How; seat: Seat; tide: Seat; partner: string; mineEasy: boolean; line?: string; seed: string }

/** The sentence under a popped vote. `tide` is who held it when the votes came in. */
export function outcomeLine({ how, seat, tide, partner, mineEasy, line, seed }: Told): string {
  switch (how) {
    case 'sync': return SYNC_LINES[seeded(`${seed}:line`).int(0, SYNC_LINES.length - 1)] as string;
    case 'compromise': return `Two minds, one boat. ${line ?? ''}`.trim();
    case 'tide': return tide === seat
      ? `The tide is with you this time. Next one's ${partner}'s.`
      : `The tide is with ${partner} this time. Next one's yours.`;
    case 'easy': return mineEasy
      ? `${partner} had a feeling. You were happy to float along.`
      : `You had a feeling. ${partner} was happy to float along.`;
    case 'drift': return 'You both let go of the tiller. The tide picked.';
  }
}

const HOW_NAME: Record<How, string> = {
  sync: 'In sync', compromise: 'A third way', tide: 'The tide', easy: 'Easily done', drift: 'Adrift',
};

/** "In sync: open the pantry". */
export const outcomeStrip = (how: How, what: string): string => `${HOW_NAME[how]}: ${what.charAt(0).toLowerCase()}${what.slice(1)}`;

export const tideLine = (mine: boolean, partner: string): string =>
  `If you split, the tide is with ${mine ? 'you' : partner}.`;
export const tideRest = (mine: boolean, partner: string): string => (mine ? 'The tide is with you' : `The tide is with ${partner}`);

export const tell = {
  title: (partner: string): string => `Tell ${partner} what you saw`,
  mine: 'You told them.',
  theirs: 'Told you out loud.',
};

export const lanternLine = {
  invited: (partner: string): string => `${partner} has this tale open too. Read it by lantern?`,
  asked: (partner: string): string => `${partner} lit a lantern. Read this one together?`,
  aloud: (mine: boolean, partner: string): string => (mine ? 'You read this page aloud' : `${partner} reads this page aloud`),
  ready: (partner: string): string => `${partner} is ready to turn`,
};

export const about = (minutes: number): string => `about ${minutes} minutes`;
/** A slow reader's pace, with the voting: 911 to 970 words come out at 12 minutes. */
export const minutesOf = (words: readonly [number, number]): number => Math.round((words[0] + words[1]) / 2 / 80);
export const endingsLine = (found: number, of: number): string => `${found} of ${of} endings`;
export const endingAt = (n: number, of: number, tale: string): string => `Ending ${n} of ${of} in ${tale}`;
export const sawTitle = (partner: string): string => `Read what ${partner} saw`;
export const foundOn = (date: string): string => `First found ${date}`;
export const readOn = (date: string): string => `Read ${date}`;
export const pageOf = (n: number): string => `Page ${n}`;
export const chartText = (streams: number, found: number, of: number): string =>
  `You have followed ${streams} ${streams === 1 ? 'stream' : 'streams'} to ${found} of ${of} endings.${found < of ? ' Others are still uncharted.' : ''}`;
export const placeName = (done: number): string => (done < 1 / 3 ? 'Near the start' : done < 2 / 3 ? 'In the middle' : 'Near the end');

export const notice = {
  reveal: (tale: string): string => `${tale} has new pages for you.`,
  waiting: (tale: string): string => `A sealed vote is floating in ${tale}.`,
};
export const feedLine = (ending: string, tale: string): string => `found the ending “${ending}” in ${tale}`;
export const summaryLine = (ending: string, tale: string): string => {
  const line = `Found “${ending}” in ${tale}.`;
  return line.length > 80 ? `${line.slice(0, 79)}…` : line;
};
