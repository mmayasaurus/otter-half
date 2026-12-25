// The four launch paths (6.3). Every path shares one reward template, so the engine and the economy stay simple.
import type { AlmanacItem, IconSpec, PathDef, PathStep, RewardKey, SeasonId } from '../types';
import { TIDES } from './tides';

export const PATH_STEPS = 28 as const;
export const PATH_HEADLINE_STEP = 24 as const;

type Amounts = { shells?: number; pearls?: number };

/** Display amounts per economy key this kit requests (7.1). A test holds them against `rewards.preview`. */
export const PATH_KEY_AMOUNTS: Readonly<Record<string, Amounts>> = {
  'milestone.both.shells-10': { shells: 10 },
  'milestone.both.shells-20': { shells: 20 },
  'milestone.both.shells-30': { shells: 30 },
  'milestone.both.shells-50': { shells: 50 },
  'milestone.purse.pearls-1': { pearls: 1 },
  'milestone.purse.pearls-2': { pearls: 2 },
  'milestone.purse.pearls-3': { pearls: 3 },
  'milestone.raft-day': { pearls: 3 },
};

/** Step number to economy key: the fixed template. Steps that are missing here pay an item and nothing else. */
const TEMPLATE: readonly (readonly [RewardKey, readonly number[]])[] = [
  ['milestone.both.shells-10', [1, 2, 3, 5, 6, 8]],
  ['milestone.both.shells-20', [10, 11, 12, 13, 15, 16, 18]],
  ['milestone.both.shells-50', [20, 22, 23, 25, 26]],
  ['milestone.purse.pearls-1', [7, 17]],
  ['milestone.purse.pearls-2', [21, 27]],
  ['milestone.purse.pearls-3', [PATH_STEPS]],
];

export const ITEM_STEPS: readonly number[] = [4, 9, 14, 19, 24, 28];

interface ItemIn { slug: string; name: string; icon: IconSpec; blurb: string }
interface PathIn {
  id: string; season: SeasonId; title: string; icon: IconSpec; blurb: string; finishLine: string;
  /** Items for steps 4, 9, 14, 19, 24 and 28, in that order. */
  items: readonly [ItemIn, ItemIn, ItemIn, ItemIn, ItemIn, ItemIn];
}

function build(p: PathIn): PathDef {
  const keyOf = new Map<number, RewardKey>();
  for (const [key, ns] of TEMPLATE) for (const n of ns) keyOf.set(n, key);
  const steps: PathStep[] = [];
  for (let n = 1; n <= PATH_STEPS; n++) {
    const key = keyOf.get(n);
    const { shells, pearls } = key ? PATH_KEY_AMOUNTS[key] : ({} as Amounts);
    const step: PathStep = { n, reward: {} };
    if (key) step.key = key;
    if (shells) step.reward.shells = shells;
    if (pearls) step.reward.pearls = pearls;
    const at = ITEM_STEPS.indexOf(n);
    if (at >= 0) {
      const item = p.items[at];
      step.reward.itemRef = `season.${p.id}.${item.slug}`;
      step.name = item.name;
      step.icon = item.icon;
      step.blurb = item.blurb;
    }
    if (n === PATH_HEADLINE_STEP) step.headline = true;
    steps.push(step);
  }
  return {
    id: p.id, season: p.season, title: p.title, icon: p.icon, blurb: p.blurb, finishLine: p.finishLine, edition: 1, steps,
  };
}

export const PATHS: readonly PathDef[] = [
  build({
    id: 'greenwater', season: 'spring', title: 'Greenwater Path', icon: '🌱',
    blurb: 'Up the creek while everything is waking: soft rain, loud birds, and mud with real ambition.',
    finishLine: 'Walked, start to finish. The first green of the year is yours to keep.',
    items: [
      { slug: 'seedling-pot', name: 'Seedling Pot', icon: '🪴', blurb: 'One small sprout, two gardeners, a great deal of encouragement.' },
      { slug: 'puddle-boots', name: 'Puddle Boots', icon: '👢', blurb: 'A pair each. Tested in every puddle between here and the point.' },
      { slug: 'rain-bell-chime', name: 'Rain-Bell Chime', icon: '🔔', blurb: 'Only rings when it rains, which makes rain rather more welcome.' },
      { slug: 'nest-basket-shelf', name: 'Nest-Basket Shelf', icon: '🪺', blurb: 'Woven by someone small with strong opinions about twigs.' },
      { slug: 'blossom-arbour', name: 'Blossom Arbour', icon: '🌸', blurb: 'An arch of slow pink blossom to float under. It lets go of a petal now and then, on purpose.' },
      { slug: 'pressed-first-petal', name: 'Pressed First Petal', icon: '💮', blurb: 'The very first one down, kept flat between two pages of the Almanac.' },
    ],
  }),
  build({
    id: 'sunwake', season: 'summer', title: 'Sunwake Path', icon: '☀️',
    blurb: 'Long bright days out past the sandbar, following the stripe the sun leaves on the water.',
    finishLine: 'Walked, start to finish. There is still a little sand in everything.',
    items: [
      { slug: 'striped-float-ring', name: 'Striped Float Ring', icon: '🛟', blurb: 'Otters float perfectly well without one. That is not the point of it.' },
      { slug: 'sun-visors', name: 'Sun Visors', icon: '🧢', blurb: 'A matching pair. Excellent for squinting at boats with authority.' },
      { slug: 'driftwood-deck-chair', name: 'Driftwood Deck Chair', icon: '🪑', blurb: 'Folds three ways. Two of them are correct.' },
      { slug: 'shell-wind-spinner', name: 'Shell Wind-Spinner', icon: '🌀', blurb: 'Turns in the lightest air and throws little coins of light about the place.' },
      { slug: 'hammock-for-two', name: 'Hammock for Two', icon: '🏝️', blurb: 'Strung between two posts over the shallows. Sways whether or not anyone is in it.' },
      { slug: 'jar-of-warm-sand', name: 'Jar of Warm Sand', icon: '⏳', blurb: 'Scooped up at the end of the longest day. Hold it and it is still warm.' },
    ],
  }),
  build({
    id: 'emberleaf', season: 'autumn', title: 'Emberleaf Path', icon: '🍁',
    blurb: 'Through the turning woods behind the beach, where every gust brings down another handful of copper.',
    finishLine: 'Walked, start to finish. The kettle is on and the leaves can do as they please.',
    items: [
      { slug: 'kelp-leaf-wreath', name: 'Kelp-Leaf Wreath', icon: '🌿', blurb: 'For the door. Smells of salt, bark and a job well done.' },
      { slug: 'knitted-scarves', name: 'Knitted Scarves', icon: '🧣', blurb: 'One each, from the same ball of wool. Technically still attached for the first week.' },
      { slug: 'toadstool-stool', name: 'Toadstool Stool', icon: '🍄', blurb: 'Exactly the right height for thinking on.' },
      { slug: 'amber-window-lamp', name: 'Amber Window Lamp', icon: '🪔', blurb: 'Makes any window look like someone is home and pleased about it.' },
      { slug: 'storm-glass-stove', name: 'Storm-Glass Stove', icon: '🔥', blurb: 'A driftwood-fed stove with a round glass door. The glow keeps time with the wind.' },
      { slug: 'gold-leaf-in-wax', name: 'Gold Leaf in Wax', icon: '🍂', blurb: 'The best leaf of the whole walk, sealed on the day it fell.' },
    ],
  }),
  build({
    id: 'frostglass', season: 'winter', title: 'Frostglass Path', icon: '❄️',
    blurb: 'A slow walk through the cold months, from the first frost on the window to a sky full of slow green light.',
    finishLine: 'Walked, start to finish. The ice has made a note of both sets of paws.',
    items: [
      { slug: 'frost-fern-pane', name: 'Frost Fern Pane', icon: '🪟', blurb: 'A window that grew its own garden overnight and has kept it.' },
      { slug: 'bobble-hats', name: 'Bobble Hats', icon: '🧶', blurb: 'One each. The bobbles are, by long tradition, slightly too big.' },
      { slug: 'little-snow-otter', name: 'Little Snow Otter', icon: '⛄', blurb: 'Two pebbles, one twig, a surprising amount of character.' },
      { slug: 'icicle-string-lights', name: 'Icicle String Lights', icon: '🎇', blurb: 'They drip light instead of water. The floor stays dry and very pretty.' },
      { slug: 'aurora-skylight', name: 'Aurora Skylight', icon: '🌌', blurb: 'A window in the roof for lying under. On clear nights the sky does its slow ribbon trick.' },
      { slug: 'ice-clear-pebble', name: 'Ice-Clear Pebble', icon: '🧊', blurb: 'Clear all the way through, with one tiny bubble of last winter in the middle.' },
    ],
  }),
];

export const PATH_BY_ID: ReadonlyMap<string, PathDef> = new Map(PATHS.map((p) => [p.id, p]));

export function pathById(id: string | null | undefined): PathDef | undefined {
  return id ? PATH_BY_ID.get(id) : undefined;
}

/** "Frostglass" from "Frostglass Path". */
export function shortTitle(p: Pick<PathDef, 'title'>): string {
  return p.title.replace(/ Path$/, '');
}

/** All 32 things the Almanac can give: 24 path items and 8 small-tide gifts. */
export const ALMANAC_ITEMS: readonly AlmanacItem[] = [
  ...PATHS.flatMap((p) =>
    p.steps.flatMap((s) =>
      s.reward.itemRef ? [{ itemRef: s.reward.itemRef, name: s.name!, blurb: s.blurb!, icon: s.icon!, source: 'season' }] : [],
    ),
  ),
  ...TIDES.map((t) => ({ ...t.gift, source: 'tide' })),
];

export const ITEM_BY_REF: ReadonlyMap<string, AlmanacItem> = new Map(ALMANAC_ITEMS.map((i) => [i.itemRef, i]));
