// Chapter 9: the small texts. No Snarl, so no phase lines, no regroup and no invitation to one.
import type { BanterSetDef, ChapterDef } from '@/kits/rpg-engine';
import { definePrompts } from '@/kits/rpg-content';

export const together: NonNullable<ChapterDef['together']> = {
  crossroads: 'The path down is narrow, and there are four of you. It would be good to choose the order together.',
  tieup: 'There is one knot left. There is room on it for you.',
};
export const feed: NonNullable<ChapterDef['feed']> = {
  tied: 'The first knot is tied. Four hands, one rope, no fuss.',
  star: 'There is one more light than there are lines. It is called {star}.',
};
export const recap: string[] = [
  'All of the lines in the sea begin at one root, and one of the first two Tenders was still holding on to it.',
  'We found the other one. There was a coat, and a ferry, and not much talking.',
  'It held. Everyone came. Fray stayed with us.',
];

export const prompts = definePrompts([
  { id: 'ch9-k-ninety', text: 'What would you two bicker about happily at ninety?' },
  { id: 'ch9-k-goose', text: 'Which story of yours do I still laugh at, every single time?' },
  { id: 'ch9-k-two-of', text: 'We are packing a small camp with two of everything. What are the first three things?' },
  { id: 'ch9-k-again', depth: 'embers', text: 'Finish the line: a small thing we could do again every so often is...' },
  { id: 'ch9-k-picked-up', depth: 'embers', text: 'What is something you put down for a while and were glad to pick up again?' },
  { id: 'ch9-k-old-hands', depth: 'embers', text: 'Which two people do you know who are good at being two people? What do they do?' },
  { id: 'ch9-k-bring-word', depth: 'embers', text: 'If you could send me one short line from the far end of the sea, what would it say?' },
  { id: 'ch9-k-took-hold', depth: 'deep-coals', text: 'When did you feel me take the other end of something?' },
]);

export const banter: BanterSetDef = { id: 'ch9-banter', exchanges: [
  { lines: [['a', 'Do you think we will be like that?'], ['b', 'Like what?'], ['a', 'Arguing about salt.'], ['b', 'It does want salt.']] },
  { lines: [['a', 'You are humming.'], ['b', 'I am not. It is the rope.'], ['a', 'The rope does not know that song.']] },
  { a: 'curious', lines: [['a', 'What was here before the first knot?'], ['b', 'Two people with a rope, I expect.'], ['a', 'And before that?'], ['b', 'One of them, looking for the other one.']] },
  { a: 'wry', lines: [['a', 'We came all this way for a bit of string.'], ['b', 'You ironed your scarf for it.'], ['a', 'It is a very old bit of string.']] },
  { b: 'steady', lines: [['a', 'Are you tired?'], ['b', 'A little. You?'], ['a', 'A little.'], ['b', 'Sit, then. It has been here since the start. It will be here after tea.']] },
  { b: 'sunny', lines: [['a', 'It is a long way down.'], ['b', 'It is a long way down with you, though!']] },
] };
