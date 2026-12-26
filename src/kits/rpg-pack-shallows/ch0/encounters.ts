import { fx, move } from '@/kits/rpg-content';
import { always, enc, pull, snarl } from '../_kit';

export const moves = [
  move('ch0-mv-heave', 'Heave', 'slow', 'heroes', [fx.hit(150)], 'Pulls everything tight at once.'),
];

// No puzzles: the first pull is only pulling.
export const thePull = pull('ch0-pull', 'Each to an End', {
  intro: 'The Knot has two ends. Bramble Cleat is standing by one of them, not looking at the other.',
  ends: ['The top of the ladder', 'The feet of the ladder'],
  endCards: ['You get the chandler, who has brought gloves.', 'You get the painter. There is a wet brush involved.'],
  besides: ['ch0-bramble-cleat', 'ch0-fennel-bowline'],
  steps: [
    { heave: 'The rope gives a hand\'s width. Bramble says nothing, pointedly.' },
    { heave: 'The funnel shows. It is half one color and half another.' },
    { heave: 'The ladder comes out between you, long as the quay, with twenty years of rope sliding off it.' },
  ],
  done: 'Bramble takes one end of the ladder. Fennel takes the other. It is the only way to hold a ladder.',
  fray: 'Fray wraps twice round the free end and leans back like a much larger rope.',
});

const fuss = [always('mv-fuss', 'threatening')];
export const knot = snarl('ch0-harbor-knot', 'The Harbor Knot', 'ch0', {
  center: 'center-borrowed-ladder', art: 'snarl-harbor-knot', payload: 'ch0-mv-heave', pull: thePull,
  scale: { tanglePct: 60, hitPct: 85 },
  phases: [
    { below: 100, ai: fuss, firstAt: 2, every: 4, rounds: 3, knots: ['either', 'either'],
      line: 'The ball of rope shifts. Somewhere inside, a ferry bell goes clonk.' },
    { below: 50, ai: fuss, every: 4, rounds: 3, knots: ['a', 'b'],
      line: 'A funnel pokes out and toots. Two loops hang loose, one on each side.' },
  ],
  look: 'A house-sized ball of mooring rope with a red ferry funnel sticking out.',
  stagger: 'It sits down. The ferry bell goes clonk, in relief.',
  settle: 'It lets go of the harbor, one coil at a time, and is only rope.',
});

const gentle = { settledPct: [96, 100] as [number, number], rounds: [2, 5] as [number, number] };
export const encounters = [
  enc('ch0-enc-loose-threads', 1, ['stray-thread', 'stray-thread'], { band: gentle }),
  enc('ch0-enc-sock-drawer', 1, ['odd-sock', 'odd-sock'], { band: gentle }),
  enc('ch0-enc-harbor-knot', 2, [], { snarl: 'ch0-harbor-knot', lootTableId: 'ch0-loot-snarl', band: { settledPct: [90, 100], rounds: [6, 9] } }),
];
