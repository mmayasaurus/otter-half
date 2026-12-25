// The kit's own Keystones, collections and number lines (spec 6.2, 6.3, 6.6). Data only.
import type { KeepsakesManifest, KeystoneDef, SetDef, SetItem } from './types';

const M = 'meta-keepsakes';
type Own = Omit<KeystoneDef, 'id' | 'moduleId'> & { slug: string };
const stone = ({ slug, ...def }: Own): KeystoneDef => ({ id: `${M}.${slug}`, moduleId: M, ...def });

const keystones: KeystoneDef[] = [
  stone({
    slug: 'paw-in-paw', title: 'Paw in Paw', icon: '🐾', blurb: 'Together Days, counted for good.', scope: 'raft',
    source: { stat: 'meta.together-days' }, tiers: [5, 40, 150], pace: 3.5, unit: ['day', 'days'], link: '/',
  }),
  stone({
    slug: 'rising-tide', title: 'Rising Tide', icon: '🌊', blurb: 'The Bond level the two of you have reached.', scope: 'raft',
    source: { stat: 'meta.bond-level', combine: 'best' }, tiers: [4, 12, 25], pace: 1, unit: ['level', 'levels'], link: '/',
  }),
  stone({
    slug: 'four-winds', title: 'Four Winds', icon: '🧭',
    blurb: 'Corners of the app you have both wandered into: Cove, Together, Play, Adventure.', scope: 'raft',
    source: { stat: 'meta.pillars' }, tiers: [2, 3, 4], pace: 1, unit: ['corner', 'corners'], link: '/',
  }),
  stone({
    slug: 'wide-water', title: 'Wide Water', icon: '🗺️', blurb: 'Different things on the Raft that either of you has tried.',
    scope: 'raft', source: { stat: 'meta.tried' }, tiers: [5, 15, 30], pace: 2, unit: ['thing', 'things'], link: '/play',
  }),
  stone({
    slug: 'same-shore', title: 'Same Shore', icon: '🏖️', blurb: 'Things you have each tried, even on different days.',
    scope: 'raft', source: { stat: 'meta.tried', combine: 'each' }, tiers: [3, 10, 20], pace: 1, unit: ['thing', 'things'],
    link: '/play',
  }),
  stone({
    slug: 'shelf-hoppers', title: 'Shelf Hoppers', icon: '🎲',
    blurb: 'Game shelves you have played from: words, arcade, table, party.', scope: 'raft',
    source: { stat: 'meta.shelves' }, tiers: [2, 3, 4], pace: 1, unit: ['shelf', 'shelves'], link: '/play',
  }),
  stone({
    slug: 'game-night', title: 'Game Night', icon: '🌙', blurb: 'Games and rounds the two of you have finished with each other.',
    scope: 'raft', source: { stat: 'meta.together' }, tiers: [5, 40, 150], pace: 4, unit: ['game', 'games'], link: '/play',
  }),
  stone({
    slug: 'two-paddles', title: 'Two Paddles', icon: '🛶', blurb: 'Things cleared side by side, same team.', scope: 'raft',
    source: { stat: 'meta.coop' }, tiers: [3, 25, 100], pace: 2, unit: ['clear', 'clears'], link: '/play',
  }),
  stone({
    slug: 'good-sports', title: 'Good Sports', icon: '🤝', blurb: 'Each of you has come out on top this many times.',
    scope: 'raft', source: { stat: 'meta.wins', combine: 'each' }, tiers: [3, 20, 60], pace: 1.5, unit: ['win each', 'wins each'],
    link: '/play',
  }),
  stone({
    slug: 'play-on', title: 'Play On', icon: '🎈', blurb: 'Rounds, runs and puzzles finished by either of you.', scope: 'raft',
    source: { stat: 'meta.plays' }, tiers: [20, 150, 500], pace: 10, unit: ['round', 'rounds'], link: '/play',
  }),
  stone({
    slug: 'beachcombers', title: 'Beachcombers', icon: '🐚', blurb: 'Finds the tide has brought the Raft.', scope: 'raft',
    source: { stat: 'meta.items-found' }, tiers: [6, 16, 30], pace: 4, unit: ['find', 'finds'], link: '/logbook/sets',
  }),
  stone({
    slug: 'full-shelf', title: 'Full Shelf', icon: '🗄️', blurb: 'Collections completed, every last piece.', scope: 'raft',
    source: { stat: 'meta.sets-complete' }, tiers: [1, 2, 4], pace: 0.6, unit: ['shelf', 'shelves'], link: '/logbook/sets',
  }),
  stone({
    slug: 'otter-halves', title: 'Otter Halves', icon: '🧩', blurb: 'Two halves joined into a whole.', scope: 'raft',
    source: { stat: 'meta.pairs-joined' }, tiers: [1, 4, 10], pace: 0.5, unit: ['pair', 'pairs'], link: '/logbook/sets',
  }),
  stone({
    slug: 'cairn-builders', title: 'Cairn Builders', icon: '🪨', blurb: 'Stones the two of you have set on the cairn.', scope: 'raft',
    source: { stat: 'meta.raft-tiers' }, tiers: [6, 15, 30], pace: 2, unit: ['stone', 'stones'], link: '/logbook/keystones',
  }),
  stone({
    slug: 'pressed-pages', title: 'Pressed Pages', icon: '📖', blurb: 'Keepsake cards kept in the Logbook.', scope: 'raft',
    source: { stat: 'meta.cards-kept' }, tiers: [1, 8, 24], pace: 0.5, unit: ['page', 'pages'], link: '/logbook/cards',
  }),
  stone({
    slug: 'lucky-tide', title: 'Lucky Tide', icon: '🍀',
    blurb: 'You each found a piece of one collection on the very same day.', scope: 'raft', hidden: true,
    source: { stat: 'meta.same-day-finds' }, tiers: [1], pace: 1, link: '/logbook/sets',
  }),
  stone({
    slug: 'sea-legs', title: 'Sea Legs', icon: '🦦', blurb: 'Rounds, runs and puzzles you have finished.', scope: 'member',
    source: { stat: 'meta.plays' }, tiers: [10, 75, 250], pace: 5, unit: ['round', 'rounds'], link: '/play',
  }),
  stone({
    slug: 'curious-otter', title: 'Curious Otter', icon: '🔭', blurb: 'Different things on the Raft you have tried.', scope: 'member',
    source: { stat: 'meta.tried' }, tiers: [4, 12, 25], pace: 1, unit: ['thing', 'things'], link: '/play',
  }),
  stone({
    slug: 'keen-eye', title: 'Keen Eye', icon: '👀', blurb: 'Finds your own paws turned up.', scope: 'member',
    source: { stat: 'meta.items-found' }, tiers: [3, 8, 16], pace: 2, unit: ['find', 'finds'], link: '/logbook/sets',
  }),
  stone({
    slug: 'high-water-mark', title: 'High-Water Mark', icon: '📈', blurb: 'Times you topped a best of your own.', scope: 'member',
    source: { stat: 'meta.bests' }, tiers: [3, 15, 40], pace: 1, unit: ['time', 'times'], link: '/play',
  }),
  stone({
    slug: 'page-turner', title: 'Page Turner', icon: '🔖', blurb: 'Keepsake cards you chose to keep.', scope: 'member',
    source: { stat: 'meta.cards-kept' }, tiers: [1, 5, 15], pace: 0.4, unit: ['page', 'pages'], link: '/logbook/cards',
  }),
  stone({
    slug: 'hold-fast', title: 'Hold Fast', icon: '⚓', blurb: 'Paw Holds the two of you have finished.', scope: 'raft', needsBoth: true,
    source: { stat: 'meta-rhythm.pawHolds' }, tiers: [5, 30, 100], pace: 3, unit: ['hold', 'holds'], link: '/',
  }),
  stone({
    slug: 'high-tide', title: 'High Tide', icon: '🌕', blurb: 'Tide Goal marks reached, week after week or now and then.',
    scope: 'raft', source: { stat: 'meta-rhythm.tideGoalTiers' }, tiers: [3, 20, 60], pace: 2, unit: ['mark', 'marks'], link: '/',
  }),
  stone({
    slug: 'little-hellos', title: 'Little Hellos', icon: '👋', blurb: 'One of you sends a chirp, the other sends one back.',
    scope: 'raft', source: { mirror: ['meta-home.touchSent', 'meta-home.touchAnswered'] }, tiers: [3, 15, 8], pace: 3,
    unit: ['hello', 'hellos'], roles: ['sends a hello', 'answers it'], link: '/',
  }),
  stone({
    slug: 'tied-with-kelp', title: 'Tied with Kelp', icon: '🎁', blurb: 'One of you leaves a treat pouch, the other opens it.', scope: 'raft',
    source: { mirror: ['meta-economy.giftSent', 'meta-economy.giftOpened'] }, tiers: [1, 4, 2], pace: 0.3, unit: ['pouch', 'pouches'],
    roles: ['leaves a pouch', 'opens it'], link: '/purse',
  }),
  stone({
    slug: 'all-unpacked', title: 'All Unpacked', icon: '📦', blurb: 'Moving-in crates you have both opened.', scope: 'raft',
    needsBoth: true, source: { stat: 'meta-onboarding.cratesBoth' }, tiers: [1, 4, 7], pace: 4, unit: ['crate', 'crates'], link: '/',
  }),
  stone({
    slug: 'same-wave', title: 'Same Wave', icon: '🫶', blurb: 'You held paws at the very same moment.', scope: 'raft', hidden: true,
    source: { stat: 'meta-rhythm.pawHoldLive' }, tiers: [1], pace: 1, link: '/',
  }),
  stone({
    slug: 'steady-paddler', title: 'Steady Paddler', icon: '🚣', blurb: 'Days you dipped a paw in. Any days, in any order.',
    scope: 'member', source: { stat: 'meta-rhythm.daysStamped' }, tiers: [7, 40, 150], pace: 4, unit: ['day', 'days'], link: '/',
  }),
  stone({
    slug: 'thoughtful-paws', title: 'Thoughtful Paws', icon: '🎀', blurb: 'Treat pouches you have left for your partner.', scope: 'member',
    source: { stat: 'meta-economy.giftSent' }, tiers: [1, 5, 15], pace: 0.3, unit: ['pouch', 'pouches'], link: '/purse',
  }),
];

// ----- collections ---------------------------------------------------------------------------------------------

type Whole = [slug: string, name: string, icon: string, note: string];

function halves(setId: string, wholes: Whole[], uncommon: string): SetItem[] {
  return wholes.flatMap(([slug, name, icon, note]) =>
    (['left', 'right'] as const).map((half) => ({
      id: `${setId}.${slug}-${half[0]}`, name, icon, half, pair: slug, note,
      ...(slug === uncommon ? { rarity: 'uncommon' as const } : {}),
    })),
  );
}

const HALF_HINT = 'A half washes up for each of you whenever a Keystone settles.';
const REWARD = 'a page for the Logbook';
const shelf = (slug: string, title: string, order: number, rest: Pick<SetDef, 'blurb' | 'hint'>, items: SetItem[]): SetDef => ({
  id: `${M}.${slug}`, moduleId: M, title, order, ...rest, items,
  rewardRef: `${M}:card:${M}.${slug}`, rewardLabel: REWARD, link: '/logbook/keystones',
});

const sets: SetDef[] = [
  shelf('tideline-twins', 'Tideline Twins', 10, {
    blurb: 'Four shells the last wave split in two.', hint: HALF_HINT,
  }, halves(`${M}.tideline-twins`, [
    ['moon-scallop', 'Moon Scallop', '🐚', 'Pale as a porch light. The halves hum a little when they meet.'],
    ['kelp-cockle', 'Kelp Cockle', '🐚', 'Smells faintly of low tide, in the nice way.'],
    ['lantern-clam', 'Lantern Clam', '🐚', 'Hold it to the sun and the edges glow.'],
    ['ribbon-tellin', 'Ribbon Tellin', '🐚', 'Striped like a deckchair somebody loved.'],
  ], 'lantern-clam')),
  shelf('deep-shelf-twins', 'Deep Shelf Twins', 20, {
    blurb: 'From where the light goes blue and slow.', hint: HALF_HINT,
  }, halves(`${M}.deep-shelf-twins`, [
    ['freckled-mussel', 'Freckled Mussel', '🐚', 'Every speckle in a different place on each side. Almost.'],
    ['storm-oyster', 'Storm Oyster', '🐚', 'Rough outside, pearly inside, like most good things.'],
    ['midnight-ark', 'Midnight Ark', '🐚', 'So dark it looks wet even when it is dry.'],
    ['velvet-cockle', 'Velvet Cockle', '🐚', 'Soft at the ribs. It asks to be stroked and does not mind.'],
  ], 'storm-oyster')),
  shelf('far-reef-twins', 'Far Reef Twins', 30, {
    blurb: 'Carried a long way to end up side by side.', hint: HALF_HINT,
  }, halves(`${M}.far-reef-twins`, [
    ['sugar-wedge', 'Sugar Wedge', '🐚', 'Small enough to vanish in a pocket, so it lives here.'],
    ['sunrise-scallop', 'Sunrise Scallop', '🐚', 'Pink at the hinge, gold at the rim, up before everyone.'],
    ['drum-clam', 'Drum Clam', '🐚', 'Tap one half and the other answers. Nobody knows how.'],
    ['windowpane-oyster', 'Windowpane Oyster', '🐚', 'Thin enough to read a letter through.'],
  ], 'sunrise-scallop')),
  shelf('pocket-treasures', 'Pocket Treasures', 40, {
    blurb: 'Small things worth the weight.', hint: 'One turns up whenever a personal Keystone settles.',
  }, ([
    ['sea-glass-marble', 'Sea-glass Marble', '🔮', 'Was a bottle once. Has moved on.'],
    ['kelp-ring', 'Knotted Kelp Ring', '🪢', 'Fits no finger in particular, so it fits them all.'],
    ['driftwood-whistle', 'Driftwood Whistle', '🪵', 'One note. A good one.'],
    ['speckled-pebble', 'Speckled Pebble', '🥚', 'Warm on one side, as if it had only just been put down.'],
    ['gull-feather', 'Gull Feather', '🪶', 'Traded fairly, for a crust and some conversation.'],
    ['brass-bell', 'Tiny Brass Bell', '🔔', 'Rings by itself before good news. Or when dropped.'],
    ['cork-boat', 'Cork Boat', '⛵', 'Seaworthy in a teacup.'],
    ['lucky-button', 'Lucky Button', '🟤', 'Four holes, one story, several versions.'],
  ] satisfies Whole[]).map(([slug, name, icon, note]) => ({
    id: `${M}.pocket-treasures.${slug}`, name, icon, note,
    ...(slug === 'sea-glass-marble' || slug === 'brass-bell' ? { rarity: 'uncommon' as const } : {}),
  }))),
];

// ----- the Numbers page ----------------------------------------------------------------------------------------

const line = (slug: string, label: string, icon: string, stat: string, order: number, format?: 'days') => ({
  id: `${M}.${slug}`, moduleId: M, label, icon, order,
  source: stat === 'meta.bond-level' ? { stat, combine: 'best' as const } : { stat },
  ...(format ? { format } : {}),
});

export default {
  keystones,
  sets,
  numbers: [
    line('n-together-days', 'Together Days', '🐾', 'meta.together-days', 10, 'days'),
    line('n-days-afloat', 'Days afloat', '🛟', 'meta.days-afloat', 20, 'days'),
    line('n-bond', 'Bond level', '🌊', 'meta.bond-level', 30),
    line('n-stones', 'Stones on the cairn', '🪨', 'meta.raft-tiers', 40),
    line('n-finds', 'Finds washed up', '🐚', 'meta.items-found', 50),
    line('n-pairs', 'Halves joined into wholes', '🧩', 'meta.pairs-joined', 60),
    line('n-shelves', 'Shelves completed', '🗄️', 'meta.sets-complete', 70),
    line('n-pages', 'Pages kept', '📖', 'meta.cards-kept', 80),
    line('n-tried', 'Things tried', '🗺️', 'meta.tried', 90),
    line('n-together', 'Finished together', '🌙', 'meta.together', 100),
    line('n-plays', 'Rounds played', '🎈', 'meta.plays', 110),
  ],
} satisfies KeepsakesManifest;
