// Insight and weekly-summary templates (spec 6.7). Hedged, plain, no grades.
import type { SeaState } from '../types';

export const DOMINANT_SINGLE: Record<SeaState, string> = {
  sparkling: 'Mostly sparkling water lately.',
  still: 'Mostly still water lately.',
  choppy: 'A fair bit of choppy water lately.',
  foggy: 'A fair bit of fog on the water lately.',
};
/** {a} is a state name in lower case, {b} the second state's noun. */
export const DOMINANT_WITH = 'Mostly {a} water, with some {b}.';
export const DOMINANT_MIX = 'A real mix lately.';

export const WEEK_OPENINGS: Record<SeaState | 'mixed', string[]> = {
  sparkling: [
    'Last week had plenty of sparkle on the water.',
    'Last week ran bright more days than not.',
    'Last week the water kept catching the light.',
  ],
  still: [
    'Last week the water was mostly still.',
    'Last week kept an easy, level tide.',
    'Last week was quiet water, most days.',
  ],
  choppy: [
    'Last week had a lot of chop in it, and you kept noting it anyway.',
    'Last week the water was stirred up more often than not.',
    'Last week was a bumpy crossing, written down as it went.',
  ],
  foggy: [
    'Last week sat low and hazy for a good part of it.',
    'Last week had a lot of fog on the water.',
    'Last week was heavy going, and you noted it all the same.',
  ],
  mixed: [
    'Last week was a bit of everything.',
    'Last week the water kept changing its mind.',
    'Last week was patchwork water: no single kind won.',
  ],
};

/** {word} and {n}. */
export const WORD_REPEAT_LINES = [
  "‘{word}’ came up {n} times.",
  "You reached for ‘{word}’ {n} times.",
  "The word of the week, by a whisker: ‘{word}’, {n} times.",
];
/** {a} and {b}. */
export const WORD_PAIR_LINES = [
  "Words you reached for: ‘{a}’ and ‘{b}’.",
  "Two words from the week: ‘{a}’ and ‘{b}’.",
  "‘{a}’ and ‘{b}’ both got a mention.",
];
/** {Label} starts the sentence, {label} sits inside it. */
export const COMPANION_LINES = [
  '{Label} kept turning up on the brighter days.',
  '{Label} was around for most of the brighter days.',
  'The brighter days often had {label} in them.',
];
export const PLAIN_CLOSINGS = [
  "That's the whole report. No grades.",
  "Nothing to do with any of this. It's just yours to see.",
  "End of notes. Your otter has filed them under 'yours'.",
  "That's all. A week, written in water.",
  'No score attached. There never is.',
  'Filed and done. On to the next tide.',
];
export const SOFT_CLOSINGS = [
  'Rough water is still water you got through.',
  'A heavy week, and you kept a record of it anyway.',
  'No fixing needed here. It was a hard stretch, plainly.',
  'The notes are kept. Whatever comes next can come gently.',
];

/** A short phrase per care kind for companion lines ('checkin' is on every row by construction, so it has none). */
export const CARE_LABELS: Record<string, string> = {
  goal: 'ticking a goal',
  reflection: 'a page in Reed Notes',
  gratitude: 'a good tide noted',
  reframe: 'a pebble flipped',
  breath: 'a slow breath',
  grounding: 'a grounding moment',
  release: 'a muscle release',
  movement: 'a splash break',
  sound: 'a listen',
  focus: 'a focus row',
  rest: 'a proper rest',
  winddown: 'a wind-down',
  kindness: 'a kindness',
  ritual: 'a ritual for two',
};

export const INSIGHT_FOOTER = "A pattern in your own notes, nothing more. It can't say what causes what.";
export const INSIGHT_NONE = "No clear patterns yet, and that's fine. Tags help this page notice things.";
export const INSIGHT_EARLY = 'Patterns appear here after a couple of weeks of notes. No rush.';
