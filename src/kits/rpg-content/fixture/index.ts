import type { Beat, SceneDef } from '@/kits/rpg-engine';
import { definePack, definePrompts, move, fx } from '../define';

/**
 * Chapter `fx0`, The Practice Shoal: small, real, and written to touch every code path a feature needs before the
 * first chapter pack exists. Loaded in development and in tests only; it is never in the manifest.
 */
const line = (who: string, text: string): Beat => ({ k: 'line', who, text });
const say = (text: string): Beat => line('narrator', text);
const region = 'fx0-practice-shoal';

const scenes: SceneDef[] = [
  {
    id: 'fx0-hello', title: 'Mind the Step', regionId: region, kind: 'scene', est: 40,
    alt: 'A low sandbank with a signpost, a bench and a great many ropes laid out for practice.',
    yarn: '{a} and {b} found the Practice Shoal, and read the sign twice.',
    sections: [{ id: 'start', beats: [
      say('The Practice Shoal is dry for most of the day. There is a sign. The sign says PRACTICE, underlined.'),
      line('dabble', 'I wrote the sign. The underline was extra.'),
      { k: 'line', who: 'hero-a', text: 'What are we practicing?', if: [{ flag: 'goose-fed', op: 'unset' }] },
      { k: 'line', who: 'hero-a', text: 'Hello again. We fed the goose.', if: [{ flag: 'goose-fed', op: 'set' }] },
      line('dabble', 'Everything, but smaller.'),
      { k: 'banter', setId: 'fx0-banter' },
      { k: 'give', bundle: { mats: { 'spare-line': 1 }, flags: { arrived: 1 } } },
    ] }],
  },
  {
    id: 'fx0-fork', title: 'The Toll Goose', regionId: region, kind: 'scene', est: 60,
    alt: 'A goose in an official-looking hat, standing across a plank.',
    yarn: '{a} and {b} were stopped by a goose, and got past it with dignity.',
    sections: [
      { id: 'start', beats: [
        say('A goose stands across the plank. It has a hat, so it is official.'),
        { k: 'line', who: 'narrator', text: 'It recognizes you, and salutes with one wing.', if: [{ flag: 'toll-settled', op: 'set' }] },
        line('hero-a', 'Do we pay it?'),
        line('hero-b', 'I think it pays us, if we stand here long enough.'),
        { k: 'spotlight', trait: 'wits', atLeast: 2, text: '{hero} notices the hat says PROPERTY OF A DIFFERENT GOOSE.' },
        { id: 'toll', k: 'choice', lead: 'alternate', options: [
          { id: 'pay', label: 'Pay in biscuit', to: 'paid', set: [{ flag: 'goose-fed' }] },
          { id: 'wait', label: 'Wait politely', to: 'waited' },
          { id: 'hat', label: 'Ask about the hat', to: 'hat', needs: { trait: 'wits', atLeast: 2 } },
        ] },
      ] },
      { id: 'paid', beats: [say('The goose issues a receipt. It is a smaller biscuit.'), { k: 'goto', to: 'across' }] },
      { id: 'waited', beats: [say('You wait. The goose waits. A second goose arrives and relieves the first one of its duties.'), { k: 'goto', to: 'across' }] },
      { id: 'hat', beats: [say('The goose removes the hat slowly and is, at once, just a goose.'), { k: 'goto', to: 'across' }] },
      { id: 'across', beats: [say('The plank is nine feet long. It has been a very long nine feet.'), { k: 'give', bundle: { mats: { 'tumbled-glass': 1 } } }] },
    ],
  },
  {
    id: 'fx0-vote', title: 'High Rope, Low Rope', regionId: region, kind: 'scene', together: true, est: 90,
    alt: 'Two ropes across a narrow channel, one high and dry, one low and dripping.',
    yarn: '{a} and {b} crossed the channel by rope, and have agreed on how it went.',
    sections: [
      { id: 'start', beats: [
        say('Two ropes cross the channel. One is high. One is low. Both have been tied by somebody with confidence.'),
        { id: 'ways', k: 'crossroads', together: true, options: [
          { id: 'high', label: 'Take the high rope', to: 'high', way: 'a', set: [{ flag: 'rope', n: 1 }] },
          { id: 'low', label: 'Take the low rope', to: 'low', way: 'b', set: [{ flag: 'rope', n: 2 }] },
        ] },
      ] },
      { id: 'high', beats: [say('The view is excellent. You are both trying not to look at it.'), { k: 'goto', to: 'cross' }] },
      { id: 'low', beats: [say('The water is cold at the ankle and informative at the knee.'), { k: 'goto', to: 'cross' }] },
      { id: 'cross', beats: [
        { id: 'balance', k: 'check', trait: 'finesse', difficulty: 1, setback: 'setback', mixed: 'mixed', clean: 'clean', flourish: 'flourish' },
      ] },
      { id: 'setback', beats: [say('The rope sneezes. There is no other word for it. You arrive on the far side, wet, and rather pleased.')] },
      { id: 'mixed', beats: [say('You cross. One hat does not. It waves on its way out to sea.')] },
      { id: 'clean', beats: [say('Paw over paw, no fuss, both boots dry.'), { k: 'give', bundle: { mats: { 'spare-line': 1 } } }] },
      { id: 'flourish', beats: [say('Halfway over you both let go with one paw, at the same moment, to wave at the goose.'), { k: 'give', bundle: { mats: { 'spare-line': 2 } } }] },
    ],
  },
  {
    id: 'fx0-tie-up', title: 'Two Ends of a Short Rope', regionId: region, kind: 'tieup', together: true, est: 120,
    alt: 'A short thick rope between two posts, with a lantern hung in the middle.',
    yarn: '{a} and {b} tied up the Practice Shoal. It counts.',
    sections: [{ id: 'start', beats: [
      say('One rope, two posts. Dabble has a clipboard and is trying to look as if this happens every day.'),
      line('dabble', 'One of you on each end, please. Then pull until it is a line.'),
      { id: 'pull', k: 'pull', pullId: 'fx0-pull' },
      { k: 'line', who: 'dabble', text: 'You took the high rope. I wrote that down.', if: [{ flag: 'rope', op: 'eq', n: 1 }] },
      line('both', 'Tied.'),
      { id: 'toast', k: 'toast' },
      { id: 'star', k: 'name', what: 'star' },
      { k: 'give', bundle: { mats: { 'spare-line': 3, 'ember-salt': 1 }, loot: [{ tableId: 'fx0-loot-crate', level: 5 }], flags: { tied: 1 } } },
    ] }],
  },
];

export default definePack({
  id: 'fx0',
  chapter: {
    id: 'fx0', index: 90, title: 'The Practice Shoal', regionId: region, levels: [1, 5],
    expeditions: [
      {
        index: 0, kind: 'story', title: 'Everything, but Smaller', level: 3, rows: 9,
        pins: [
          { row: 0, kind: 'scene', defId: 'fx0-hello' },
          { row: 1, kind: 'untangle', defId: 'fx0-two-threads' },
          { row: 4, kind: 'camp', defId: 'fx0-camp' },
          { row: 7, kind: 'scene', defId: 'fx0-vote', together: true },
          { row: 8, kind: 'snarl', defId: 'fx0-the-muddle', then: { kind: 'tieup', defId: 'fx0-tie-up' } },
        ],
        pools: {
          untangle: ['fx0-two-threads', 'fx0-sock-and-sulk'], knotty: ['fx0-granny'], scene: ['fx0-fork', 'fx0-hello'],
          cache: ['fx0-cache-crate', 'loot-cache'], trader: ['fx0-trader'],
        },
      },
      {
        index: 1, kind: 'short', title: 'A Quick Turn Round the Bank', level: 3, rows: 5,
        pins: [
          { row: 0, kind: 'scene', defId: 'fx0-fork' },
          { row: 3, kind: 'camp', defId: 'fx0-camp' },
          { row: 4, kind: 'knotty', defId: 'fx0-granny' },
        ],
        pools: { untangle: ['fx0-two-threads', 'fx0-sock-and-sulk'], scene: ['fx0-hello'], cache: ['loot-cache'], trader: ['fx0-trader'] },
      },
      {
        index: 2, kind: 'short', title: 'The Same Walk, Again', level: 3, rows: 5, fixedMap: 'fx0-map-same-walk',
        pins: [], pools: { untangle: ['fx0-two-threads'] },
      },
    ],
    snarlId: 'fx0-the-muddle', tieupSceneId: 'fx0-tie-up', prologueSceneId: 'fx0-hello', tendingIds: ['fx0-tend-goose'],
    regroup: {
      lines: ['There was a sit-down. It was a very good sit-down, with a rock.'],
      hints: { 'fx0-the-muddle': ['The Knots show what they need. One of you can usually leave it.'] },
    },
    feed: { tied: 'The Practice Shoal is tied. The new star over it is called {star}.' },
    recap: ['A sandbank, a goose, a great deal of practice.'],
  },
  region: {
    id: region, name: 'The Practice Shoal', blurb: 'A sandbank where everything is slightly smaller, so nobody minds.',
    rules: {
      weights: { untangle: 5, knotty: 1, scene: 2, cache: 2, trader: 1 },
      min: { cache: 1 }, max: { knotty: 1, trader: 1 }, fightsPerRoute: [2, 5], laneTags: ['waterline', 'boardwalk', 'dune'],
      fallbacks: [['.S.', '.U.', 'SU.', '.UC', '.M.', 'U.S', 'CU.', '.S.', '.F.'], ['.S.', 'U.U', '.UC', '.M.', '.F.']],
    },
  },
  moves: [move('fx0-mv-heap', 'Heap Up', 'slow', 'heroes', [fx.hit(150)], 'The whole pile leans over on both of you.')],
  encounters: [
    { id: 'fx0-two-threads', level: 1, foes: ['le-stray-thread', 'le-stray-thread'], lootTableId: 'loot-untangle' },
    { id: 'fx0-sock-and-sulk', level: 3, foes: ['le-odd-sock', 'le-sulk'], lootTableId: 'loot-untangle' },
    { id: 'fx0-granny', level: 5, foes: ['le-granny-knot', 'le-kink'], lootTableId: 'loot-knotty' },
    { id: 'fx0-the-muddle', level: 5, foes: [], snarl: 'fx0-the-muddle', lootTableId: 'loot-snarl' },
  ],
  snarls: [{
    id: 'fx0-the-muddle', name: 'The Muddle', chapterId: 'fx0', art: 'snarl-harbor-knot', center: 'center-borrowed-ladder',
    scale: { tanglePct: 85, hitPct: 135 },
    phases: [
      {
        belowPct: 100, sayLineId: 'fx0-muddle-wakes',
        ai: [
          { when: { k: 'focusAtLeast', n: 2 }, use: 'mv-tie-in-a-loop', target: 'mostFocus' },
          { when: { k: 'always' }, use: 'mv-fuss', target: 'mostTangled' },
        ],
        knots: { knots: [{ by: 'either', need: 'soaked' }, { by: 'either', need: 'any' }], rounds: 2, every: 4, effectId: 'fx0-mv-heap', firstAt: 2 },
      },
      {
        belowPct: 50, sayLineId: 'fx0-muddle-halfway',
        ai: [
          { when: { k: 'focusAtLeast', n: 2 }, use: 'mv-flap', target: 'mostTangled' },
          { when: { k: 'always' }, use: 'mv-fuss', target: 'threatening' },
        ],
        knots: { knots: [{ by: 'a', need: 'lit' }, { by: 'b', need: 'snagged' }, { by: 'either', need: 'any' }], rounds: 2, every: 4, effectId: 'fx0-mv-heap' },
      },
    ],
    pull: {
      id: 'fx0-pull', title: 'The Short Rope', prompt: 'Which end is yours?', ends: ['The post end', 'The lantern end'], beats: 2,
      intro: 'It is four feet long. It still takes two.', done: 'The rope comes up out of the sand, and is a line.',
      fray: 'Fray has the other end, and is taking it very seriously.',
      steps: [{ heave: 'The rope complains, briefly, about the hour.' }, { heave: 'Something in the sand says "oh, fine" and lets go.' }],
    },
    staggerLineId: 'fx0-muddle-staggers', settleLineId: 'fx0-muddle-settles',
  }],
  scenes,
  camps: [{
    id: 'fx0-camp', regionId: region, banterSetId: 'fx0-banter', promptIds: ['fx0-ask-sparks', 'fx0-ask-embers', 'fx0-ask-coals'],
    vignettes: [
      { id: 'fx0-camp-bench', text: 'The bench seats two and a kettle. The kettle has the good end.' },
      { id: 'fx0-camp-sign', text: 'From here you can read the sign the right way round.', if: [{ flag: 'arrived', op: 'gte', n: 1 }] },
      { id: 'fx0-camp-goose', text: 'The goose has followed you. It has brought its own mug.', if: [{ flag: 'goose-fed', op: 'set' }] },
    ],
  }],
  prompts: definePrompts([
    { id: 'fx0-ask-sparks', text: 'What is a small thing you are oddly good at?' },
    { id: 'fx0-ask-embers', text: 'When did you last surprise yourself?', depth: 'embers' },
    { id: 'fx0-ask-coals', text: 'What is something you would like more practice at, with company?', depth: 'deep-coals' },
  ]),
  oddJobs: [
    { id: 'fx0-job-goose', title: 'Goose Relations', text: 'Settle anything within sight of the goose.', pair: false, weight: 5, minChapter: 0, n: 1, goal: { k: 'settle' } },
    { id: 'fx0-job-both', title: 'Both Names, Please', text: 'Each of you signs in at one Kettle.', pair: true, weight: 5, minChapter: 0, n: 1, goal: { k: 'kettle' } },
  ],
  quests: [{
    id: 'fx0-q-toll', chapterId: 'fx0', title: 'A Matter of Toll', giver: 'dabble', blurb: 'The goose would like a word, and then some rope.',
    requires: [], give: { mats: { 'tumbled-glass': 2 }, flags: { 'toll-settled': 1 } },
    steps: [
      { id: 'meet', text: 'Meet the goose on the plank.', goal: { k: 'run', kind: 'scene', defId: 'fx0-fork' } },
      { id: 'rope', text: 'Settle two Stray Threads for the goose.', goal: { k: 'settle', looseEndId: 'le-stray-thread', n: 2 } },
    ],
  }],
  errands: [{
    id: 'fx0-errand-paint', name: 'Repaint the Sign', hours: 2, lootTableId: 'loot-errand-2h', rolls: 3,
    docket: ['The sign now says PRACTICE in a second color.', 'Ran out of paint at PRACTI. Went back for more.', 'The goose has signed the sign.'],
    sendOffLines: ['Had somebody hold the ladder. The letters are much straighter.'],
  }],
  lootTables: [{ id: 'fx0-loot-crate', rolls: 2, entries: [
    { weight: 40, drop: { k: 'item', rarityFloor: 1 } }, { weight: 60, drop: { k: 'table', id: 'loot-mats-mixed' } },
  ] }],
  caches: [{ id: 'fx0-cache-crate', lootTableId: 'fx0-loot-crate', finds: ['A crate marked SMALL CRATE. Inside is a smaller one, and then the good part.'] }],
  traders: [{
    id: 'fx0-trader', npcId: 'barnaby-crank', shell: 'A tin bucket with a very fine door.',
    greetings: ['Shells, or a good story. The story has to have an ending.'],
    stock: [
      { materialId: 'spare-line', n: 3, price: 'small', limit: 2 }, { materialId: 'sturdy-patch', price: 'medium', limit: 1 },
      { baseId: 'it-spare-button', price: 'medium', limit: 1 },
    ],
  }],
  tending: [{ id: 'fx0-tend-goose', chapterId: 'fx0', sceneId: 'fx0-fork', weight: 1, requires: [{ flag: 'tied', op: 'set' }] }],
  banter: [{ id: 'fx0-banter', exchanges: [
    { lines: [['a', 'Is this the real one or the practice one?'], ['b', 'Practice.'], ['a', 'It looks very real.']] },
    { a: 'fussy', lines: [['a', 'Everything here is two thirds of the right size.'], ['b', 'So are the problems.']] },
    { b: 'bold', lines: [['a', 'We are only practicing.'], ['b', 'I am practicing winning.']] },
  ] }],
  lines: {
    'fx0-muddle-wakes': 'The pile of rope notices you, one loop at a time.',
    'fx0-muddle-halfway': 'Half of it is on the ground. The other half has opinions about that.',
    'fx0-muddle-staggers': 'Every Knot gives at once. The Muddle sits down, astonished.',
    'fx0-muddle-settles': 'And there, in the middle, is the end of somebody\'s borrowed ladder.',
    'fx0-two-threads-intro': 'Two threads, one post, no agreement.',
    'fx0-sock-and-sulk-intro': 'A sock is hiding under a cloud. The cloud is not pleased about it.',
    'fx0-granny-intro': 'It is a knot the size of an armchair. A smaller one is egging it on.',
    'fx0-shoal-arrive': 'The Practice Shoal. Please practice.',
  },
  fallbackMaps: [{
    id: 'fx0-map-same-walk', genV: 1, start: ['n01'], finale: 'n41',
    nodes: [
      { id: 'n01', row: 0, lane: 1, kind: 'scene', defId: 'fx0-hello', next: ['n10', 'n12'] },
      { id: 'n10', row: 1, lane: 0, kind: 'untangle', defId: 'fx0-two-threads', next: ['n21'] },
      { id: 'n12', row: 1, lane: 2, kind: 'untangle', defId: 'fx0-sock-and-sulk', next: ['n21'] },
      { id: 'n21', row: 2, lane: 1, kind: 'untangle', defId: 'fx0-two-threads', next: ['n31'] },
      { id: 'n31', row: 3, lane: 1, kind: 'camp', defId: 'fx0-camp', next: ['n41'] },
      { id: 'n41', row: 4, lane: 1, kind: 'knotty', defId: 'fx0-granny', next: [] },
    ],
  }],
  extras: {
    looks: { 'fx0-the-muddle': 'A heap of mooring rope as tall as a shed, with the end of a ladder sticking out.' },
    settleLines: { 'fx0-the-muddle': 'It was a ladder and a lot of worry, and the ladder is fine.' },
  },
});
