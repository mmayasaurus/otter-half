import { fx, move } from '@/kits/rpg-content';
import { always, enc, pull, puzzle, saved, snarl } from '../_kit';

export const moves = [
  { ...move('ch1-mv-thicken', 'Thicken', 'swift', 'self', [fx.cover(90, 2)], 'Grows a second wall in front of the first.'), cost: 2 as const },
  move('ch1-mv-close-over', 'Close Over', 'slow', 'heroes', [fx.hit(200)], 'Puts the light out. Means well.'),
];

const clover = 'Clover makes a small noise. The notebook is consulted again.';
const burdock = 'Burdock closes both eyes. Not that one.';
export const thePull = pull('ch1-pull', 'Tall Ones First', {
  intro: 'One of you holds the notebook. One of you holds the shears. Neither is much use without the other.',
  ends: ['The notebook', 'The shears'],
  endCards: ['You read. The handwriting leans like kelp in a current.', 'You cut. Burdock has the other handle and is breathing carefully.'],
  besides: ['ch1-clover-thimble', 'ch1-burdock-shackle'],
  steps: [
    { heave: 'The tall one goes over slowly. Light comes down the gap like something poured.',
      puzzles: [puzzle(1, 'Year nine. Take the tall ones first.', 'Three fronds. Which goes first?', [
        ['wide', 'The wide one shading the bed', clover],
        ['tall', 'The tall one touching the surface'],
        ['pale', 'The small pale one', burdock],
      ])] },
    { heave: 'The bed underneath has not seen the sun in years. Something in it is already green.',
      puzzles: [puzzle(1, 'Then whatever stands in another\'s light.', 'Two fronds left. Which goes now?', [
        ['pale', 'The small pale one', burdock],
        ['wide', 'The wide one shading the bed'],
      ])] },
    { heave: 'Burdock lets go of the shears. Clover wipes them and hangs them where everyone can reach.',
      puzzles: [puzzle(0, 'There is a label on the small pale frond: "Planted the week Clover arrived."',
        'The notebook has one line left: "Leave the young ones. They are the point." What now?', [
          ['small', 'Cut the small one too', 'Clover\'s spines go flat. Read the line again.'],
          ['wrasse', 'Ask the wrasse', 'The wrasse looks at you for some time. It does not take questions.'],
          ['down', 'Put the shears down'],
        ])] },
  ],
  done: 'Noon arrives in Greenhush, eleven years late and very bright.',
  fray: 'Fray loops the handle and pulls when you pull. It has decided it is shears.',
});

export const overgrowth = snarl('ch1-overgrowth', 'The Overgrowth', 'ch1', {
  center: 'center-planting-notes', art: 'snarl-overgrowth', payload: 'ch1-mv-close-over', pull: thePull,
  scale: { tanglePct: 80, hitPct: 100 },
  phases: [
    { below: 100, ai: [saved(2, 'ch1-mv-thicken', 'self'), always('mv-fuss', 'mostTangled')], firstAt: 2, every: 4, rounds: 3, knots: ['a', 'b'],
      line: 'The kelp leans in. It is not unfriendly. It is just a great deal.' },
    { below: 66, ai: [saved(2, 'ch1-mv-thicken', 'self'), always('mv-pelt', 'mostTangled')], every: 3, rounds: 2, knots: ['a', 'b'],
      line: 'A window opens in the green. It is the size of a plate.' },
    { below: 33, ai: [always('mv-pelt', 'mostTangled')], every: 4, rounds: 3, knots: ['a', 'b', 'either'],
      line: 'Tall ones first, the notebook said. The tall ones have heard.' },
  ],
  look: 'A wall of kelp, all of it labeled, with one small lit window.',
  stagger: 'A frond droops. Somebody has been wanting to do that for years.',
  settle: 'It leans back. There is a garden in there. There always was.',
});

export const encounters = [
  enc('ch1-enc-stray-shoots', 4, ['stray-thread', 'stray-thread', 'limpet']),
  enc('ch1-enc-lost-and-leafy', 4, ['odd-sock', 'odd-sock', 'kink']),
  enc('ch1-enc-stuck-fast', 5, ['limpet', 'odd-sock', 'kink']),
  enc('ch1-enc-splice-school', 5, ['stray-thread', 'stray-thread', 'stray-thread']),
  enc('ch1-enc-mitten-weather', 6, ['lone-mitten', 'lone-mitten', 'plot-twist']),
  enc('ch1-enc-undergrowth', 6, ['old-habit', 'kink', 'kink']),
  enc('ch1-enc-deep-shade', 7, ['limpet', 'lone-mitten', 'lone-mitten']),
  enc('ch1-enc-thicket', 7, ['plot-twist', 'kink', 'limpet']),
  enc('ch1-enc-granny-knot', 5, ['granny-knot', 'limpet']),
  enc('ch1-enc-grudge', 6, ['grudge', 'stray-thread', 'stray-thread']),
  enc('ch1-enc-shed-door', 7, ['granny-knot', 'old-habit', 'stray-thread']),
  enc('ch1-enc-overgrowth', 8, ['limpet'], { snarl: 'ch1-overgrowth', lootTableId: 'ch1-loot-snarl' }),
];
