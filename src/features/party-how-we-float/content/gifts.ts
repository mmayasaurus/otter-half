import type { LineQuiz } from '../types';
import { author, line, openers, tries } from './author';

const { pick, rank, slide, toss } = author('gifts');

export const quiz: LineQuiz = {
  kind: 'lines', id: 'float-0009', rev: 1, slug: 'gifts',
  blurb: 'Socks, brass whales and nine dropped hints. What makes a present a good one, and when it should turn up. Price never comes into it.',
  lines: [
    line('use', 'Purely delightful', 'Properly useful', [
      'You both like a present with no purpose at all. The dafter the better.',
      'You two like a good thing done nicely: useful, with a wink.',
      'You both light up at a thing that works. A really good torch is romance.',
      '{high} likes a present with a job and {low} likes one with a grin. A very silly tea towel is hard to beat.',
      '{high} would love a ladder and {low} would love a brass whale. At least nobody will buy the same thing twice.',
    ]),
    line('when', 'On the big day', 'Any old Tuesday', [
      'You both save it for the day itself, ribbon and all. Waiting is part of the wrapping.',
      'Something on the day, something out of the blue. You two keep a pleasant mix going.',
      'You both think a dull Tuesday is the best day for a parcel. No reason needed.',
      '{low} loves the build-up and {high} loves the bolt from the blue. A card on the day and a treat much later does both.',
      '{high} cannot hold on to a present and {low} would not dream of opening it early. The hiding place matters.',
    ]),
    line('hint', 'Total secret', 'Shared wish list', [
      'You both want the gasp. Lists are for shopping.',
      'You two leave small clues and enjoy it when they are found.',
      'A list, a link and the right size: you both think that is kind, and it is.',
      '{high} would happily send a link and {low} would rather be guessed at. Three ideas on a list, one picked in secret, covers both.',
      '{high} knows exactly what is coming and beams anyway, {low} wants to be amazed. Two lovely faces to unwrap for.',
    ]),
  ],
  questions: [
    pick(1, 'You find the perfect present, four months early.', 'Presents found early', 'Where is your best hiding place?', [
      ["Hidden so well I'll lose it", { when: 10, hint: 10 }], ["They'll have it by teatime", { when: 95 }],
      ["It's a ladder. They'll never guess.", { hint: 15 }], ["I've dropped nine hints already", { hint: 85 }]]),
    slide(2, 'Best kind of present.', 'The best kind of present', 'What is the best useless thing you own?', 'Useless and wonderful', 'Used every day', 'use'),
    toss(3, 'A parcel turns up, for no reason at all.', 'A parcel for no reason', 'What would you love to find on the doormat?', ['The very best kind', { when: 90 }], ['Oh, save it for the day!', { when: 10 }]),
    rank(4, 'Which three would you happily unwrap?', 'Happily unwrapped', 'What was the best thing you ever unwrapped?', [
      ['Really good socks', { use: 90 }], ['A tiny brass whale', { use: 10 }], ['The exact thing I asked for', { hint: 95 }],
      ["Something I'd never have guessed", { hint: 5 }], ['A treat on a dull Thursday', { when: 90 }], ['A box marked "not until the 9th"', { when: 10 }]]),
    slide(5, 'A present lands best on a day that is…', 'The right day for a present', 'Which day of the year needs one most?', 'Already special', 'Completely ordinary', 'when'),
    pick(6, "What makes a present feel like it's really for you?", 'Feeling thought of', 'When did someone get it exactly right?', [
      ['It fixes a small daily nuisance', { use: 95 }], ["It's daft, and only I'd get it", { use: 5, hint: 25 }],
      ['Somebody listened when I said it', { hint: 80 }], ['I had no idea I wanted it', { hint: 5 }]]),
    toss(7, 'Birthday presents.', 'Birthday presents', 'What is the birthday morning routine?', ['All of them, before breakfast', { when: 10 }], ['One then, the rest whenever', { when: 90 }]),
    pick(8, "Someone asks what you'd like.", 'Being asked for ideas', 'So, what would you like?', [
      ["Here's a list, with links", { hint: 95, use: 75 }], ['Oh, nothing. (Not nothing.)', { hint: 30 }],
      ['Absolutely no clues from me', { hint: 5 }], ['Something that makes me laugh', { use: 10 }]]),
    toss(9, 'You unwrap an umbrella.', 'Unwrapping an umbrella', 'What would the perfect umbrella look like?', ['At last. A good umbrella.', { use: 90 }], ['Does it do anything silly?', { use: 10 }]),
  ],
  openers: openers({
    calm: ['Same ribbon, same bow', 'You two like presents in much the same way, so the guessing is half done.'],
    blend: ['Socks with whales on', 'You agree on some of what makes a good present and surprise each other with the rest.'],
    stretch: ['Two kinds of unwrapping', 'You each have your own idea of a perfect present. Knowing both makes shopping easier.'],
    poles: ['A toolbox and a music box', 'One loves what works and one loves what sings. Somebody will always be delighted.'],
  }),
  tries: tries('gifts', [
    ['Find one thing that is useful and ridiculous at the same time. Send a photo if it cannot be posted.', 'use'],
    ['Agree on one ordinary day this month for a tiny treat. Forget to mention which hour.', 'when'],
    ['Each write a list of three small wishes. The other picks one and says nothing.', 'hint'],
    ['Give a present that costs nothing: a drawing, a playlist, an hour, a very good stone.', 'any'],
    ['Each name the best present you ever gave, and how you came up with it.', 'any'],
    ['Wrap something ordinary beautifully and hand it over with a straight face. Apart? Do it on camera.', 'any'],
  ]),
};
