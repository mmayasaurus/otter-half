import type { ChapterInput, PromptInput } from '../shared/build';
import { snarlHints } from './snarl';

type ChapterText = ChapterInput['chapter'];

export const lines: Record<string, string> = {
  'ch5-c1-insync': 'Two pairs of slippers turn the same way at once. Sorrel makes a small note of it, and folds the note.',
  'ch5-c1-split': 'One of you was sitting down and one of you was standing up. The current picks a chair; the next call goes the other way.',
  'ch5-c2-insync': 'You look at each other over the two dams and both nod. It is a good deal quicker than anything the owners have managed.',
  'ch5-c2-split': 'Quietly, or all together. Both are kind. The current goes one way down the hill; the next call goes the other.',
  'ch5-hh-4': 'Two breaths, one pipe. H. goes too fast and I go too slow and the glass comes out right, so we have stopped discussing it. H.',
  'ch5-hh-5': 'Bathed at both houses to be polite. They finish each other\'s sentences and have not noticed. H. says not to point it out. It is like telling somebody they are whistling. H.',
};

export const regroup: ChapterText['regroup'] = {
  lines: [
    'You regroup at the Kettle. For once it is the warmest thing on the island, and knows it.',
    'Two towels, two biscuits, one bench. Saffron calls the effort a solid seven.',
    'Fray has wrung itself out and is steaming by the fire, looking ready.',
    'The ice has not gone anywhere. It is ice. You have time for a second cup.',
  ],
  hints: { 'ch5-enc-snarl': snarlHints },
};
export const together: ChapterText['together'] = {
  crossroads: 'There are two chairs on the bridge, and something to decide. One chair is yours.',
  snarl: 'The Cold Shoulder is facing both ways. There is a side for each of you.',
  tieup: 'Two valves, two Tenders. One of them is yours.',
};
export const feed: ChapterText['feed'] = {
  snarl: 'The Cold Shoulder has thawed. Both sides claim to have gone second.',
  tied: 'The line to Emberglass Springs is lit. {a} and {b} brought the water back up to nine out of ten. {star} is on the chart.',
};
export const recap: ChapterText['recap'] = [
  'At Emberglass Springs two bathhouses were not speaking, and said so to everyone.',
  'There were two dams. Each was a secret, and they were made of the same jug.',
  'Captain Sorrel Quay tied a knot when nobody was looking. I was looking. It was a very good one.',
];
export const prompts: PromptInput[] = [
  { id: 'ch5-k-one-degree', depth: 'sparks', tags: ['emberglass-springs'], text: 'What would make this week exactly one degree warmer?' },
  { id: 'ch5-k-slippers', depth: 'sparks', tags: ['emberglass-springs'], text: 'If you ran a bathhouse, what would be the one rule on the door?' },
  { id: 'ch5-k-warmed-up', depth: 'embers', tags: ['emberglass-springs'], text: 'Who warmed you up this week, and how?' },
];
