// Chapter 8: the small texts. Lines that have a field in the engine's types go there; the rest have fixed ids.
import type { BanterSetDef, ChapterDef, Id } from '@/kits/rpg-engine';
import { definePrompts } from '@/kits/rpg-content';

export const lines: Record<Id, string> = {
  'ch8-p1': 'It is made of notes. Every one of them starts the same way and then stops.',
  'ch8-p2': 'It unfolds one, reads it, and folds it up smaller.',
  'ch8-p3': 'It has stopped hiding the pages. It is holding them out.',
  'ch8-stagger': 'All the pages turn over at once. For a moment there is nothing it can hide.',
  'ch8-settled': 'It sits down among its own pages, and lets out a long, papery breath.',
  // For the receipt of the third expedition, when both heroes have the same Calling.
  'ch8-found-two': 'Two of these. Of course there are.',
};

export const regroup: NonNullable<ChapterDef['regroup']> = {
  lines: [
    'You sit down in aisle thirty-nine. Somebody has already put a rug there, and two cups.',
    'Nettle has you down as "temporarily mislaid". There is a biscuit in the file.',
    'It has not gone anywhere. It is still in aisle forty, folding and unfolding, wondering how to put it.',
  ],
  hints: { 'ch8-enc-unsaid': [
    'It interrupts. Let one of you clear things up while the other one finishes the sentence.',
    'It puts off whoever has saved the most. Spend yours a little sooner, or let your partner do the saving.',
    'Save up once. The big one was made for this.',
  ] },
};
export const together: NonNullable<ChapterDef['together']> = {
  crossroads: 'The night desk has a form for the two of you. It has two boxes for signing.',
  snarl: 'The Unsaid is sitting in aisle forty with its knees up. It would be easier with both of you there.',
  tieup: 'There is a sheet of paper that wants folding, and it is too big for one. One end of it is yours.',
};
export const feed: NonNullable<ChapterDef['feed']> = {
  snarl: 'Aisle forty has started to hum along with the others.',
  tied: 'The line to Belowdecks is lit. Please collect your belongings.',
  star: 'There is a new star, straight up from Belowdecks. It is called {star}. It has been given a label.',
};
export const recap: string[] = [
  'At the bottom of the sea is a place where everything ever dropped has been kept, and dusted.',
  'Two people there had been meaning to say something about a kettle. We helped them fold it.',
  'We found out what we lost on the first day. And Fray has an address.',
];

export const prompts = definePrompts([
  { id: 'ch8-k-by-smell', text: 'Describe something you once lost, but only by how it smelled.' },
  { id: 'ch8-k-pigeonhole', text: 'There is a pigeonhole here with your name on it. What is in it?' },
  { id: 'ch8-k-label', text: 'Somebody has tied a label on you. What does it say, and who wrote it?' },
  { id: 'ch8-k-lost-sound', text: 'Which sound would you hand in at a lost property desk, to keep it safe?' },
  { id: 'ch8-k-pocket', text: 'What is the oddest thing that you have ever found in your own pocket?' },
  { id: 'ch8-k-kind-about', depth: 'embers', text: 'What did you lose that somebody else was kind about?' },
  { id: 'ch8-k-kept', depth: 'embers', text: 'What have you kept for years that nobody else would see the point of?' },
  { id: 'ch8-k-half-said', depth: 'embers', text: 'Finish the sentence: "I have been meaning to tell you, it was lovely when you..."' },
  { id: 'ch8-k-small-lamp', depth: 'embers', text: 'What is something small about you that has turned out to be just the right size?' },
  { id: 'ch8-k-put-down', depth: 'embers', text: 'What is something you put down on purpose, and feel lighter for?' },
  { id: 'ch8-k-in-the-dark', depth: 'deep-coals', text: 'What is easier to say to me in the dark?' },
  { id: 'ch8-k-nearly-said', depth: 'deep-coals', text: 'What have you nearly said to me, and then talked about the weather instead?' },
]);

export const banter: BanterSetDef = { id: 'ch8-banter', exchanges: [
  { lines: [['a', 'What if they have my singing in here?'], ['b', 'You have not lost it.'], ['a', 'You winced.'], ['b', 'I was admiring it.']] },
  { a: 'fussy', lines: [['a', 'They have it all in order.'], ['b', 'You are going to ask for a job.'], ['a', 'I am going to ask about the labels.']] },
  { lines: [['a', 'Is that your other glove?'], ['b', 'No. It only looks as if it knows me.']] },
  { a: 'curious', lines: [['a', 'What does this one do?'], ['b', 'It says not to touch it.'], ['a', 'It does say that. It does not say why.']] },
  { b: 'bold', lines: [['a', 'It is very dark down there.'], ['b', 'I will go first.'], ['a', 'You are holding my paw.'], ['b', 'You can go first as well.']] },
  { b: 'dreamy', lines: [['a', 'Ten thousand lamps.'], ['b', 'Ten thousand and one. That one is your eye.'], ['a', 'That is a nice thing to say about an eye.']] },
  { a: 'steady', lines: [['a', 'Stay where I can see you.'], ['b', 'What if I get lost?'], ['a', 'Then they will put you on a shelf, and I will come and fill in the form.']] },
  { a: 'sunny', b: 'wry', lines: [['a', 'It is like a party where nobody knows each other!'], ['b', 'So it is like a party.'], ['a', 'Come on. That teapot is waving.']] },
] };
