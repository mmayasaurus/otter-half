// Everything a partner can send back (spec 4.10 and 6.5). All of it freshly written; none of it advice.
import type { SeaState } from '../types';

export type GestureId = 'paw' | 'lean-in' | 'cheer' | 'proud' | 'silly' | 'hug' | 'lantern' | 'on-it';
export type OtterPoseName = 'wave' | 'sit' | 'cheer' | 'paws-up' | 'juggle' | 'hug' | 'float' | 'carry';
export type OtterFaceName = 'tender' | 'delighted' | 'proud' | 'cheeky' | 'calm' | 'happy';
export type OtterCallName = 'purr' | 'coo' | 'whistle' | 'twitter' | 'chuckle' | 'hum' | 'chirp';

export interface GestureDef {
  id: GestureId;
  label: string;
  icon: string;
  pose: OtterPoseName;
  face: OtterFaceName;
  call?: OtterCallName;
  burst?: 'stars' | 'hearts';
  pair?: boolean;
}

export const GESTURES: Record<GestureId, GestureDef> = {
  paw: { id: 'paw', label: 'Seen, with love', icon: '🐾', pose: 'wave', face: 'tender', call: 'purr' },
  'lean-in': { id: 'lean-in', label: "I'm listening", icon: '👂', pose: 'sit', face: 'tender', call: 'coo' },
  cheer: { id: 'cheer', label: 'Hooray for you', icon: '🎉', pose: 'cheer', face: 'delighted', call: 'whistle', burst: 'stars' },
  proud: { id: 'proud', label: 'So proud', icon: '🌟', pose: 'paws-up', face: 'proud', call: 'twitter' },
  silly: { id: 'silly', label: 'Silly otter incoming', icon: '🤹', pose: 'juggle', face: 'cheeky', call: 'chuckle' },
  hug: { id: 'hug', label: 'Hug saved for later', icon: '🫂', pose: 'hug', face: 'tender', call: 'hum', burst: 'hearts', pair: true },
  lantern: { id: 'lantern', label: 'Lantern left on', icon: '🏮', pose: 'float', face: 'calm' },
  'on-it': { id: 'on-it', label: 'On it', icon: '🧺', pose: 'carry', face: 'happy', call: 'chirp' },
};

export type LineBank = 'listen' | 'cheer' | 'hug';
export interface Line { id: string; text: string }

export const LINES: Record<LineBank, Line[]> = {
  listen: [
    { id: 'listen-1', text: "I'm here. Take all the time you like." },
    { id: 'listen-2', text: 'That sounds like a lot to carry.' },
    { id: 'listen-3', text: 'Thank you for telling me.' },
    { id: 'listen-4', text: 'No fixing from me. Just ears.' },
    { id: 'listen-5', text: "I've read every word. I'm staying put." },
    { id: 'listen-6', text: "Whatever shape today is, I'm on your side." },
  ],
  cheer: [
    { id: 'cheer-1', text: 'Look at you go.' },
    { id: 'cheer-2', text: "Proud doesn't cover it." },
    { id: 'cheer-3', text: 'Saving a celebration for you.' },
    { id: 'cheer-4', text: "That's my favourite news today." },
    { id: 'cheer-5', text: 'Whiskers up. You did that.' },
    { id: 'cheer-6', text: 'I told the kelp. The kelp is impressed.' },
  ],
  hug: [
    { id: 'hug-1', text: 'One hug, held in reserve.' },
    { id: 'hug-2', text: 'Arms already open. Claim it whenever.' },
    { id: 'hug-3', text: 'A hug with your name on it. No expiry.' },
    { id: 'hug-4', text: 'Saving you the long kind.' },
  ],
};

/** `good` marks a tag question that takes a good day for granted: it is never offered on choppy or foggy water. */
export interface Prompt { id: string; text: string; good?: true }

export const PROMPTS_GENERAL: Prompt[] = [
  { id: 'ask-g1', text: 'What was the best minute of it?' },
  { id: 'ask-g2', text: 'How shall we mark it?' },
  { id: 'ask-g3', text: 'What do you want to remember about today?' },
  { id: 'ask-g4', text: 'Who else was part of it?' },
  { id: 'ask-g5', text: 'What surprised you?' },
  { id: 'ask-g6', text: 'What would you happily do again tomorrow?' },
  { id: 'ask-g7', text: 'Where did it start going well?' },
  { id: 'ask-g8', text: "What's the small detail I'd never guess?" },
];

/** For rough water with "Cheer me on": they asked for company in it, not for a list of highlights. */
export const PROMPTS_ROUGH: Prompt[] = [
  { id: 'ask-r1', text: 'What would count as a small win today?' },
  { id: 'ask-r2', text: 'Where shall I point the cheering?' },
  { id: 'ask-r3', text: 'What are you getting through right now?' },
  { id: 'ask-r4', text: 'What would you like me to root for?' },
];

export const PROMPTS_STATE: Partial<Record<SeaState, Prompt[]>> = {
  sparkling: [
    { id: 'ask-sp1', text: 'What got the sparkle going?' },
    { id: 'ask-sp2', text: 'What bit are you proudest of?' },
    { id: 'ask-sp3', text: 'What did it feel like right at the top?' },
    { id: 'ask-sp4', text: 'What are you itching to do next?' },
    { id: 'ask-sp5', text: 'Which moment made you grin?' },
    { id: 'ask-sp6', text: "What's the headline, in five words?" },
  ],
  still: [
    { id: 'ask-st1', text: 'What helped the water settle?' },
    { id: 'ask-st2', text: 'Where were you when it felt calmest?' },
    { id: 'ask-st3', text: 'What did you let go of today?' },
    { id: 'ask-st4', text: 'What made it feel unhurried?' },
    { id: 'ask-st5', text: 'What sound or sight went with the calm?' },
    { id: 'ask-st6', text: 'What would you bottle from today?' },
  ],
};

export const PROMPTS_TAG: Record<string, Prompt[]> = {
  work: [
    { id: 'ask-work1', text: 'What clicked today?', good: true },
    { id: 'ask-work2', text: 'Which part of work went your way?', good: true },
  ],
  made: [
    { id: 'ask-made1', text: 'Can I see what you made?' },
    { id: 'ask-made2', text: 'What was the fiddly bit of making it?' },
  ],
  moved: [
    { id: 'ask-moved1', text: 'How did moving feel today?' },
    { id: 'ask-moved2', text: 'What kind of moving was it?' },
  ],
  outside: [
    { id: 'ask-outside1', text: 'What did you notice out there?' },
    { id: 'ask-outside2', text: 'What was the sky doing?' },
  ],
  'us-time': [
    { id: 'ask-us1', text: 'What was your favourite bit of us today?', good: true },
    { id: 'ask-us2', text: 'What shall we do more of, you and me?' },
  ],
};

export const OFFERS_DISTRACT: Line[] = [
  { id: 'offer-d1', text: "Game tonight? I'll pick something daft." },
  { id: 'offer-d2', text: 'Walk and talk about anything else?' },
  { id: 'offer-d3', text: "I'll send you the silliest thing I can find." },
  { id: 'offer-d4', text: "Call later and I'll talk nonsense at you?" },
  { id: 'offer-d5', text: 'Blanket and a film, your pick?' },
  { id: 'offer-d6', text: 'Twenty questions about nothing important?' },
  { id: 'offer-d7', text: "I'll tell you a long story with no point." },
  { id: 'offer-d8', text: 'Swap three good songs each?' },
];

export const OFFERS_HELP: Line[] = [
  { id: 'offer-h1', text: 'On it. Today.' },
  { id: 'offer-h2', text: 'Yes. Tell me when.' },
  { id: 'offer-h3', text: 'I can take part of it.' },
  { id: 'offer-h4', text: "Let's do it together." },
];

const ALL_TEXT: Record<string, string> = Object.fromEntries(
  [
    ...Object.values(LINES).flat(),
    ...PROMPTS_GENERAL,
    ...PROMPTS_ROUGH,
    ...Object.values(PROMPTS_STATE).flatMap((list) => list ?? []),
    ...Object.values(PROMPTS_TAG).flat(),
    ...OFFERS_DISTRACT,
    ...OFFERS_HELP,
  ].map((item) => [item.id, item.text]),
);

/** The sentence behind a content id; '' for an id this build does not know (ignored by the UI). */
export const contentText = (id: string | undefined): string => (id ? ALL_TEXT[id] ?? '' : '');
export const allContentIds = (): string[] => Object.keys(ALL_TEXT);
