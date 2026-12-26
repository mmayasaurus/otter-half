import type { ChapterInput, PromptInput } from '../shared/build';
import { snarlHints } from './snarl';

type ChapterText = ChapterInput['chapter'];

export const lines: Record<string, string> = {
  'ch6-c1-insync': 'You both answer before Gale has got to the end of the sentence. Gale enjoys that so much that you wait while it is finished.',
  'ch6-c1-split': 'One of you is already sitting. One of you already has the loaf. The current leans one way; the next call goes the other.',
  'ch6-c2-insync': 'Gale writes it once. "Same answer. Saves ink."',
  'ch6-c2-split': 'Gale writes both down and draws a small ferry between them.',
  'ch6-hh-6': 'Still here, and the bread is very good. H. says a week; I said a week last week. We are leaving a page in the wheel, so that we will know if we have been here before. H.',
  'ch6-hh-7': 'We have been here before, and went on in the end. It was no hardship to stay and none to go, which is how you can tell. We stopped writing in this somewhere cold. H. and H.',
};

export const regroup: ChapterText['regroup'] = {
  lines: [
    'You regroup at the Kettle. It is very calm here. It would be a shame not to have a sit down.',
    'Barley sends over a loaf. It is the usual one. That is exactly what was wanted.',
    'Fray goes off to stretch, and arrives back from the other side, ready.',
    'Gale has you down as Arrivals: two. It is nice to be expected.',
  ],
  hints: { 'ch6-enc-snarl': snarlHints },
};
export const together: ChapterText['together'] = {
  crossroads: 'Gale has asked a question and is in no hurry at all for the answer. It wants both of you.',
  snarl: 'The Rut is going nowhere. That is rather the point. It is there when you both are.',
  tieup: 'The bend has an inside and an outside. One of them is yours.',
};
export const feed: ChapterText['feed'] = {
  snarl: 'The Rut has come loose. Two mugs were returned, still warm.',
  tied: 'The line to the Becalm is lit. {a} and {b} are in the log, under Departures and under Arrivals. {star} is on the chart.',
};
export const recap: ChapterText['recap'] = [
  'At the Becalm nothing happened, several times, and the bread was excellent.',
  'The current went round in a circle. Now it goes round and on. The town has stayed where it is.',
  'Gale has written "Arrivals: expected" in the log. I think that means us.',
];
export const prompts: PromptInput[] = [
  { id: 'ch6-k-same-order', depth: 'sparks', tags: ['the-becalm'], text: 'What would you happily eat every day for a year?' },
  { id: 'ch6-k-day-off', depth: 'sparks', tags: ['the-becalm'], text: 'A whole day where nothing happens. What does your perfect one have in it?' },
  { id: 'ch6-k-routine', depth: 'embers', tags: ['the-becalm'], text: 'Which of our routines would you keep exactly as it is? And which would you swap, once, to see?' },
];
