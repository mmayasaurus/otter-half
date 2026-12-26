// The four season tracks. The kit defines them and does the arithmetic; points and claims belong to the feature
// that shows them. Tracks never expire. Pure.
import { coveSeason } from './clock';
import { SEASON_ITEMS } from './goodsLinks';
import type { CoveSeason, Hemisphere, SeasonDef, SeasonStep } from './types';

const AT = [2, 5, 9, 14, 20, 27] as const;
/** Paid instead of an item step whose item the goods catalog does not have. */
export const MISSING_ITEM_SHELLS = 15;

function steps(id: string): SeasonStep[] {
  const [first, second, showpiece] = SEASON_ITEMS[id] ?? [];
  const item = (at: number, itemId: string | undefined, extra: Partial<SeasonStep> = {}): SeasonStep =>
    itemId ? { at, itemId, ...extra } : { at, shells: MISSING_ITEM_SHELLS, ...extra };
  return [
    { at: AT[0], shells: 10 },
    item(AT[1], first),
    { at: AT[2], shells: 15 },
    item(AT[3], second),
    { at: AT[4], shells: 20 },
    item(AT[5], showpiece, { pearls: 1 }),
  ];
}

export const SEASONS: SeasonDef[] = [
  {
    id: 'lantern-float', name: 'Lantern Float', season: 'stormlight',
    blurb: 'Long nights, sheltered water, kelp-bulb lanterns set drifting with a wish each.',
    steps: /* @__PURE__ */ steps('lantern-float'),
    lines: [
      'Stormlight. The lee side of the kelp is the popular side today.',
      'Somebody has hung a lantern on the last stalk. It is swinging, but it is lit.',
      'The wind has a lot to say this week. The Float nods politely and stays put.',
      'Short day, long evening, thick fur. It balances out.',
    ],
  },
  {
    id: 'welling-table', name: 'The Welling Table', season: 'welling',
    blurb: 'The cold water brings the food. Everybody eats. The kelp gets ideas.',
    steps: /* @__PURE__ */ steps('welling-table'),
    lines: [
      'The Welling is in. You can taste the green.',
      'The kelp is taller than it was this morning. It is trying not to look smug.',
      'Everyone in the cove is having second breakfast.',
      'Cold paws, busy water, good appetite. It is that time of year.',
    ],
  },
  {
    id: 'high-canopy', name: 'High Canopy', season: 'longlight',
    blurb: 'The kelp at its thickest and the evenings at their longest.',
    steps: /* @__PURE__ */ steps('high-canopy'),
    lines: [
      'Longlight: the sun is taking its time, and so can you.',
      'The canopy is so thick today that a small crab is walking across it.',
      'It is late, and it is still light, and nobody has mentioned bedtime.',
      'Warm on top, cool underneath. The otters have started turning over halfway.',
    ],
  },
  {
    id: 'wrack-fair', name: 'Wrack Fair', season: 'gathering',
    blurb: 'The lowest tides of the year leave the best tideline.',
    steps: /* @__PURE__ */ steps('wrack-fair'),
    lines: [
      'The Gathering has left a good line on the beach this morning.',
      'Everything is collecting: leaves, feathers, birds on wires, thoughts.',
      'The light has gone the colour of toast. The Float approves.',
      'Low water, long shadows, full pouches.',
    ],
  },
];

export function seasonDefFor(season: CoveSeason): SeasonDef {
  return SEASONS.find((s) => s.season === season)!;
}

export function currentSeasonDef(at: Date, hemisphere: Hemisphere): SeasonDef {
  return seasonDefFor(coveSeason(at, hemisphere));
}

/** `reached` counts the steps at or below the whole points; `next` is the first one still ahead. */
export function seasonProgress(def: SeasonDef, points: number): { reached: number; next?: { at: number; toGo: number } } {
  const whole = Number.isFinite(points) ? Math.max(0, Math.floor(points)) : 0;
  const reached = def.steps.filter((s) => s.at <= whole).length;
  const next = def.steps.find((s) => s.at > whole);
  return next ? { reached, next: { at: next.at, toGo: next.at - whole } } : { reached };
}
