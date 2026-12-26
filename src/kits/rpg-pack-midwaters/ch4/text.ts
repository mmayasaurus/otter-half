import type { ChapterInput, PromptInput } from '../shared/build';
import { snarlHints } from './snarl';

type ChapterText = ChapterInput['chapter'];

export const lines: Record<string, string> = {
  'ch4-c1-insync': 'You both said it before Clove had finished asking. Clove has logged that as Agreement, instant.',
  'ch4-c1-split': 'One of you had a pen out. One of you had already set off. The current picks a direction; the next call goes the other way.',
  'ch4-c2-insync': 'You each said it at the same moment, and then each pretended you had not.',
  'ch4-c2-split': 'Two good answers. The current takes the book gently one way; the next call goes the other.',
  // Logbook pages (spec 6.8): two hands, both signed H.
  'ch4-hh-1': 'For whichever two of you find this. We kept this log in turns: H. does the weather, and H. does everything else. We have never agreed which is which.',
  'ch4-hh-2': 'Day 40. H. says a line only stays tight if somebody at each end is leaning a little. I said that sounded tiring. H. said, not if you both do it. H.',
  'ch4-hh-3': 'Every line we have walked is tied to another. We followed it back once, most of the way. There is a first one. We are not saying where. It likes its privacy. H. and H.',
};

export const regroup: ChapterText['regroup'] = {
  lines: [
    'You regroup at the Kettle. Somebody has filed your last attempt under Rehearsals.',
    'Sit, biscuit, breathe. Clove notes it down as "Tenders, two, resting" and dims a lamp.',
    'Fray has been cataloged as a bandage and is taking the job seriously.',
    'The archive has waited forty years. It is quite happy to wait for a cup of tea.',
  ],
  hints: { 'ch4-enc-snarl': snarlHints },
};
export const together: ChapterText['together'] = {
  crossroads: 'Clove has a form with two boxes on it. One of them is yours.',
  snarl: 'The Misfile will keep. It is ready when you both are.',
  tieup: 'Two heaps, one scale. Pick an end when you are both about.',
};
export const feed: ChapterText['feed'] = {
  snarl: 'The Misfile has been filed. Under: settled.',
  tied: 'The line to Ledger Shoals is lit. {a} and {b} sorted it out, literally. {star} is on the chart.',
};
export const recap: ChapterText['recap'] = [
  'At Ledger Shoals the labels came off everything, and the heroes were a ladder for a while.',
  'It turned out every card said what a thing was for. I have checked mine. It says "See also: soup".',
  'They found an old logbook holding a door open. It is signed H., twice, by two people.',
];
export const prompts: PromptInput[] = [
  { id: 'ch4-k-one-word', depth: 'sparks', tags: ['ledger-shoals'], text: 'If today were filed under one word, which word?' },
  { id: 'ch4-k-lost-label', depth: 'sparks', tags: ['ledger-shoals'], text: 'What small thing do you own that nobody else could name the use of?' },
  { id: 'ch4-k-in-use', depth: 'embers', tags: ['ledger-shoals'], text: 'What were you given once that you have kept safe, and what would it look like to use it?' },
];
