// Every loose line of Still Water. Warm, short, never a promise about health, never about how long or how often.
import type { EntryId, ToolId, PauseId } from '../types';

export const HERO_LINES: string[] = [
  "The water's flat today. Take your time.",
  'Nothing here takes longer than a cup of tea.',
  "Pick the smallest one. That's allowed.",
  'Your otter saved you a spot on the swell.',
  'A minute is a real amount of time.',
  'No wrong door here. They all lead to water.',
  'Shoes off, whiskers down. Have a float.',
  'The kelp is doing nothing at all. Join it.',
];

type DoneKey = Exclude<ToolId, 'pause'> | PauseId;
/** Three per tool. At most 60 characters; no times, no amounts, no comparing, no promised effect. */
export const DONE_LINES: Record<DoneKey, [string, string, string]> = {
  breath: ['Nicely floated.', 'A few slow ones in the bank.', 'The swell says thanks for the company.'],
  sweep: ['Room, noticed.', 'Trays rinsed. You did the looking.', 'Everything is where you found it. So are you.'],
  unknot: ['Looser than you arrived.', 'Knots back in the drawer.', 'Floppy as wet kelp. Lovely.'],
  listen: ['Ears rinsed.', 'The rain can manage without you now.', 'Good listening. The sea felt heard.'],
  tide: ['Lighter pockets.', 'The tide has it from here.', 'Said, and washed away.'],
  'kind-minute': ['That was a kind thing to do.', 'You were good company for yourself.', 'Gently done.'],
  'paws-up': ['Paws rested. Off you paddle.', 'It all kept while you put it down.', 'Hands open, shoulders down. Nice.'],
  savour: ['Kept one good thing a little longer.', 'That one was worth another look.', 'Tucked safely in the good pocket.'],
};

export const VENT_PROMPTS: string[] = [
  "What's sitting heavy?",
  'Start anywhere. Spelling is optional.',
  "The crabs can't read. Go on.",
  'One word is enough.',
  "Say the thing you've been carrying.",
  'Grumbles, worries, capital letters: all welcome.',
];

export const RELEASE_LINES: string[] = [
  'Gone out with the tide.',
  'The sea has it now.',
  'Carried off. Nothing kept.',
  'Past the kelp and still going.',
];

export const TIDE_COPY = {
  title: 'Let the tide take it',
  promise: 'Nothing you write here is kept. Not on this phone, not anywhere.',
  field: 'Write it here',
  letGo: 'Let it go',
  back: 'Back to the Lee',
  away: 'The tide took it while you were away.',
  nearlyFull: 'Nearly full. Let this lot go and keep writing.',
} as const;

/** Static, always in full, always visible where it appears. Reviewed wording: do not soften, shorten or animate. */
export const SAFETY_LINE =
  "If you or someone else is in danger, or you can't keep yourself safe, contact your local emergency services or a crisis line right now. This shelf is a cozy tool, not emergency help.";

export const LEE_COPY = {
  title: 'In the Lee',
  sub: 'The sheltered side of the rock. Three quick things for a rough moment.',
  rowSub: 'For rough moments. Three quick things.',
} as const;

export interface LeeTool {
  id: 'minute' | 'sweep' | 'tide';
  title: string;
  sub: string;
}
export const LEE_TOOLS: LeeTool[] = [
  { id: 'minute', title: 'One slow minute', sub: 'Long Ebb, sixty seconds. Starts by itself.' },
  { id: 'sweep', title: 'Sense Sweep', sub: 'Land back in the room. About two minutes.' },
  { id: 'tide', title: 'Let the tide take it', sub: 'Write it, watch it go. Nothing is kept.' },
];

export const COPY = {
  subtitle: 'Small ways to settle',
  emptyTitle: 'Nothing that size here',
  emptyBody: 'Try any length, or another mood.',
  emptyAction: 'Show everything',
  kept: "Kept on this phone. It will count when you're back in signal.",
  recovered: 'Kept your earlier float.',
  favourite: "A favourite of {partner}'s. Try it whenever you like.",
  takeBack: 'Take it back',
  takenBack: 'Taken back.',
  takeBackLate: 'That one has settled in for good.',
  leeAlways: 'In the Lee is always just you.',
  cuesPointer: 'Sound, vibration, words and pace are in Cues, on any breathing screen.',
  skipStops: "Skip any stop. Your otter won't mind.",
  seesMe: 'Just you can see this.',
  seesSky: '{partner} sees a small icon, nothing else.',
  seesFull: '{partner} can see: {label}.',
} as const;

/** What to offer after a tool. `savour` offers nothing. */
export function nextAfter(id: EntryId): { entry: EntryId; seconds?: number } | null {
  switch (id) {
    case 'sense-sweep':
    case 'kind-minute':
    case 'paws-up':
      return { entry: 'even-tide', seconds: 60 };
    case 'unknot':
      return { entry: 'long-ebb', seconds: 60 };
    case 'listen':
    case 'savour':
      return null;
    default:
      return { entry: 'sense-sweep' };
  }
}

export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole);
}
