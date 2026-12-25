// The eight small tides (4.3, 6.2): one themed weekend each, back every year.
import type { TideDef } from '../types';

export const TIDES: readonly TideDef[] = [
  {
    id: 'tide.first-slides', title: 'First Slides', theme: 'The first belly-slides in fresh snow.',
    season: 'winter', monthInSeason: 1, weekend: 2, tags: ['snow', 'slides'], icon: '🛷',
    gift: {
      itemRef: 'tide.first-slides.ramp', name: 'Snow-Slide Ramp', icon: '🛷',
      blurb: 'Packed smooth by two bellies. Fast on the way down, slow on the way back up.',
    },
    lines: [
      'Fresh snow on the bank. Somebody has already been down it twice.',
      'The slide has a name now, and a queue of two.',
      'The bank is polished to a shine. One more go before tea.',
    ],
    feedLine: 'A Snow-Slide Ramp washed up during First Slides.',
  },
  {
    id: 'tide.petal-drift', title: 'Petal Drift', theme: 'Blossom petals floating past the Raft.',
    season: 'spring', monthInSeason: 0, weekend: 4, tags: ['petals', 'bloom'], icon: '🌸',
    gift: {
      itemRef: 'tide.petal-drift.bowl', name: 'Petal Bowl', icon: '🥣',
      blurb: 'A shallow bowl that always seems to have a few petals turning in it.',
    },
    lines: [
      'The first petals came round the headland this morning, very unhurried.',
      'There is blossom in everything: the kelp, the kettle, both sets of whiskers.',
      'The water is more petal than water. Paddling makes a path that closes behind.',
    ],
    feedLine: 'A Petal Bowl washed up during Petal Drift.',
  },
  {
    id: 'tide.treasure-tide', title: 'Treasure Tide', theme: 'The lowest tides of the year, and what they uncover.',
    season: 'spring', monthInSeason: 1, weekend: 3, tags: ['low-tide', 'beach-treasure', 'tide-pool'], icon: '🐚',
    gift: {
      itemRef: 'tide.treasure-tide.tray', name: 'Tide-Pool Tray', icon: '🪸',
      blurb: 'Somewhere to keep the good pebbles. They are all the good pebbles.',
    },
    lines: [
      'The tide has gone out further than it has all year. Wellies advised.',
      'Found so far: a green bottle stopper, one glove, eleven excellent pebbles.',
      'A crab is guarding the best pool. Negotiations continue.',
    ],
    feedLine: 'A Tide-Pool Tray washed up during Treasure Tide.',
  },
  {
    id: 'tide.falling-stars', title: 'Falling-Star Float', theme: 'Lying back on the water to count shooting stars.',
    season: 'summer', monthInSeason: 1, weekend: 3, tags: ['stars', 'night-sky'], icon: '🌠',
    gift: {
      itemRef: 'tide.falling-stars.net', name: 'Wishing Net', icon: '🥅',
      blurb: 'For catching wishes. Results so far: mostly moths.',
    },
    lines: [
      'Lie back, ears under, and the whole sky goes quiet. Then one falls.',
      'Counting rules agreed: both of you saw it, or it counts double.',
      'The last few are slow ones. They take their time over the lighthouse.',
    ],
    feedLine: 'A Wishing Net washed up during Falling-Star Float.',
  },
  {
    id: 'tide.glimmer-nights', title: 'Glimmer Nights', theme: 'Sparkling night water that lights up with every paddle.',
    season: 'summer', monthInSeason: 2, weekend: 2, tags: ['night-water', 'glow'], icon: '✨',
    gift: {
      itemRef: 'tide.glimmer-nights.jar', name: 'Glimmer Jar', icon: '🫙',
      blurb: 'Give it a shake and the water sparks blue for a breath or two.',
    },
    lines: [
      'Every paddle stroke leaves a trail of sparks tonight.',
      'Somebody drew a circle on the water, and it stayed lit long enough to admire.',
      'The shallows are still fizzing. Even the ropes are glowing a little.',
    ],
    feedLine: 'A Glimmer Jar washed up during Glimmer Nights.',
  },
  {
    id: 'tide.golden-kelp', title: 'Golden Kelp Days', theme: 'The kelp forest turning gold, and gathering in.',
    season: 'autumn', monthInSeason: 1, weekend: 2, tags: ['harvest', 'gold-leaves'], icon: '🍂',
    gift: {
      itemRef: 'tide.golden-kelp.garland', name: 'Gold-Leaf Garland', icon: '🎏',
      blurb: 'Kelp fronds dried to the colour of late sun.',
    },
    lines: [
      'The kelp turned overnight. The whole forest is the colour of toast.',
      'Baskets out. The good fronds are at the top, naturally.',
      'Everything is gathered, stacked and slightly damp. A fine harvest.',
    ],
    feedLine: 'A Gold-Leaf Garland washed up during Golden Kelp Days.',
  },
  {
    id: 'tide.storm-watch', title: 'Storm Watch', theme: 'A big storm, watched from somewhere warm.',
    season: 'autumn', monthInSeason: 2, weekend: 3, tags: ['storm', 'cozy'], icon: '🌩️',
    gift: {
      itemRef: 'tide.storm-watch.chime', name: 'Driftwood Wind Chime', icon: '🎐',
      blurb: 'Clonks politely in a breeze. Has opinions in a gale.',
    },
    lines: [
      'Big clouds over the point, stacked like washing. Kettle on, blankets out.',
      'The waves are showing off. Best seats are by the window.',
      'It blew itself out by morning and left the beach beautifully rearranged.',
    ],
    feedLine: 'A Driftwood Wind Chime washed up during Storm Watch.',
  },
  {
    id: 'tide.lantern-nights', title: 'Lantern Nights', theme: 'Lanterns set afloat on the longest nights.',
    season: 'winter', monthInSeason: 0, weekend: 3, tags: ['lanterns', 'long-nights'], icon: '🏮',
    gift: {
      itemRef: 'tide.lantern-nights.lantern', name: 'Kelp-Paper Lantern', icon: '🏮',
      blurb: 'Glows the green-gold of shallow water at noon.',
    },
    lines: [
      'The first lantern went out at dusk. It is still in sight, being brave.',
      'More lanterns than stars tonight, and the stars do not seem to mind.',
      'The lanterns have drifted into a line, like a very slow parade.',
    ],
    feedLine: 'A Kelp-Paper Lantern washed up during Lantern Nights.',
  },
];

export const TIDE_BY_ID: ReadonlyMap<string, TideDef> = new Map(TIDES.map((t) => [t.id, t]));
