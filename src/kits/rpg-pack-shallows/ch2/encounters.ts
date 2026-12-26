import { fx, move } from '@/kits/rpg-content';
import { always, enc, pull, puzzle, saved, snarl } from '../_kit';

export const moves = [
  { ...move('ch2-mv-grow', 'Grow in the Telling', 'swift', 'self', [fx.cover(100, 2)], 'Gets bigger every time it comes round.'), cost: 2 as const },
  move('ch2-mv-go-round', 'Go Round', 'slow', 'heroes', [fx.hit(200)], 'Visits both of you with different versions.'),
];

export const thePull = pull('ch2-pull', 'The Same Sentence', {
  intro: 'Two stalls, one square, and a Rumor in the middle of it. Each of you stands at a counter.',
  ends: ['Mallow\'s stall', 'Sedge\'s stall'],
  endCards: ['There is a warm pot, and a toad not looking across the square.', 'There are forty lanterns, and a frog about to speak.'],
  besides: ['ch2-mallow-grommet', 'ch2-sedge-halyard'],
  steps: [
    { heave: 'You each take a side of the square. The Rumor sways between you, listening.' },
    { heave: 'Both sentences arrive at the same moment. The Rumor stops changing shape.',
      puzzles: [
        puzzle(0, 'Sedge says it again, once, quietly: "I would cross the whole marsh for your soup."', 'What did Sedge say?', [
          ['toss', 'I would toss the whole batch of your soup.', 'Mallow nods grimly. That is the one Mallow already has.'],
          ['cross', 'I would cross the whole marsh for your soup.'],
          ['moss', 'I would moss the whole arch for your scoop.', 'The fog likes that one and tells everybody. Try again.'],
        ]),
        puzzle(1, 'Mallow, into the pot: "I kept a bowl back for you. Every night."', 'What has Mallow been wanting to say?', [
          ['wept', 'I wept in a bowl for you. Every night.', 'Sedge blinks. The fog is very pleased with itself.'],
          ['back', 'I kept my back to you. Every night.', 'Sedge had noticed that part.'],
          ['bowl', 'I kept a bowl back for you. Every night.'],
        ]),
      ] },
    { heave: 'It folds down, and down, into one small speech bubble with nothing in it, and settles on the soup counter.' },
  ],
  done: 'Sedge crosses the square. It takes eleven steps. Mallow has the bowl ready by the fourth.',
  fray: 'Fray holds one end of itself up to each side of the square, then points. That one.',
});

export const rumor = snarl('ch2-rumor', 'The Rumor', 'ch2', {
  center: 'center-true-words', art: 'snarl-rumor', payload: 'ch2-mv-go-round', pull: thePull,
  scale: { tanglePct: 70, hitPct: 105 },
  phases: [
    { below: 100, ai: [always('mv-fuss', 'threatening')], firstAt: 2, every: 3, rounds: 2, knots: ['a', 'b'],
      line: 'It is the size of a house and the shape of something somebody said.' },
    { below: 60, ai: [saved(2, 'ch2-mv-grow', 'self'), always('mv-flap', 'mostTangled')], every: 4, rounds: 3, knots: ['a', 'b', 'either'],
      line: 'It has changed shape. It is now what somebody else said.' },
    { below: 30, ai: [always('mv-flap', 'mostTangled')], every: 3, rounds: 2, knots: ['a', 'b'], sameRound: true,
      line: 'Everybody knows. Nobody is sure what.' },
  ],
  look: 'One enormous speech bubble made of nine smaller ones, none agreeing.',
  stagger: 'It loses its place and has to start again from the beginning.',
  settle: 'It gets shorter and shorter until it is only what was said.',
});

export const encounters = [
  enc('ch2-enc-heard-it-here', 9, ['hearsay', 'hearsay', 'half-truth']),
  enc('ch2-enc-reed-rustle', 9, ['hearsay', 'hearsay', 'kink']),
  enc('ch2-enc-market-quarrel', 9, ['tall-tale', 'half-truth', 'half-truth']),
  enc('ch2-enc-lost-in-fog', 10, ['lone-mitten', 'lone-mitten', 'limpet']),
  enc('ch2-enc-second-hand', 10, ['old-habit', 'hearsay']),
  enc('ch2-enc-stall-and-stall', 10, ['plot-twist', 'tall-tale']),
  enc('ch2-enc-whisper-row', 11, ['hearsay', 'half-truth', 'half-truth']),
  enc('ch2-enc-thick-of-it', 11, ['tall-tale', 'hearsay', 'half-truth']),
  enc('ch2-enc-fish-story', 10, ['fish-story', 'hearsay']),
  enc('ch2-enc-grudge-in-fog', 10, ['grudge', 'hearsay', 'half-truth']),
  enc('ch2-enc-whole-story', 11, ['fish-story', 'tall-tale', 'half-truth']),
  enc('ch2-enc-rumor', 11, ['hearsay'], { snarl: 'ch2-rumor', lootTableId: 'ch2-loot-snarl' }),
];
