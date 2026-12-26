import type { ConditionDef, HeroPerks, Id, MaterialDef } from '@/kits/rpg-engine';

const mat = (cls: MaterialDef['class']) => (id: Id, name: string, desc: string, buffId?: Id): MaterialDef =>
  ({ id, name, desc, class: cls, ...(buffId ? { buffId } : {}), icon: `mat-${id}` });
const m = mat('material');
const i = mat('ingredient');
const s = mat('supply');

export const materials: MaterialDef[] = [
  m('spare-line', 'Spare Line', 'Used to be a problem. Now it is rope.'),
  m('tumbled-glass', 'Tumbled Glass', 'The sea took the corners off. It keeps them somewhere.'),
  m('weathered-plank', 'Weathered Plank', 'Was a door, or a boat, or both in that order.'),
  m('ember-salt', 'Ember Salt', 'Warm to the touch, even in January. Store away from ideas.'),
  i('claim-ticket', 'Claim Ticket', 'Number 41. Somewhere, someone is holding the other half.'),
  i('fresh-idea', 'Fresh Idea', 'Keeps for about a week. Best shared.'),
  i('spare-part', 'Working Spare Part', 'Nobody knows what from. It works, though.'),
  i('kelp-frond', 'Kelp Frond', 'Long, green, and flexible about most things.'),
  i('sea-fennel', 'Sea Fennel', 'Grows on cliffs, to be difficult.'),
  i('salt-plum', 'Salt Plum', 'Sweet at the front, sea at the back.'),
  i('reed-sugar', 'Reed Sugar', 'Tastes like the good end of August.'),
  i('kettle-moss', 'Kettle Moss', 'Grows only on kettles that are used every day.'),
  i('dune-potato', 'Dune Potato', 'Found itself. Has been insufferable since.'),
  i('harbor-bean', 'Harbor Bean', 'Grows up whatever is nearest, including Tenders.'),
  i('bell-onion', 'Bell Onion', 'Rings slightly when dropped. Do not test this.'),
  i('tide-lemon', 'Tide Lemon', 'Sour twice a day, six hours apart.'),
  i('fog-mushroom', 'Fog Mushroom', 'Appears overnight and will not discuss it.'),
  i('lantern-squash', 'Lantern Squash', 'Glows a little. Nobody has asked it to stop.'),
  i('pepper-dulse', 'Pepper Dulse', 'Seaweed with a point to make.'),
  s('true-word', 'One True Word', 'Pack it, and the next check starts from the facts.', 'straight-story'),
  s('fair-weather-token', 'Fair-Weather Token', 'Good for one clear sky. Not transferable to weddings.', 'fair-weather'),
  s('sturdy-patch', 'Sturdy Patch', 'Holds on where you put it. Both of you start with cover.', 'patched'),
  s('now-stamp', 'NOW Stamp', 'Stamp the slowest thing you have. It stops being slow.', 'stamped-now'),
  s('pv-crackers', 'Salt Crackers', 'Structural. Also food.', 'snack-crackers'),
  s('pv-toffee', 'Rope Toffee', 'Chew first, pull second. The first move goes further.', 'snack-toffee'),
  s('pv-calm-tea', 'Calm Tea', 'Drink while it is still slightly too hot.', 'brew-calm'),
  s('pv-fizz', 'Loud Fizz', 'Open away from the face, and from the neighbors.', 'brew-fizz'),
  s('pv-second-wind', 'Second-Wind Broth', 'For whoever is about to say they are fine.', 'brew-second-wind'),
];

const once = (id: Id, name: string, desc: string, rest: Partial<ConditionDef>): ConditionDef =>
  ({ id, name, desc, kind: 'buff', scope: 'untangling', charges: 1, ...rest });
const meal = (id: Id, name: string, desc: string, perks: HeroPerks): ConditionDef => ({ id, name, desc, kind: 'buff', scope: 'untangling', perks });

const ICONS: Record<string, string> = {
  'straight-story': 'listen',
  'fair-weather': 'sunbreak',
  'patched': 'shield-plank',
  'stamped-now': 'spring',
  'warm-supper': 'steam',
  'scouted': 'beam',
  'meal-hearty': 'soothe',
  'meal-steady': 'poultice',
  'meal-cheerful': 'song',
  'meal-bright': 'flare',
  'meal-sharp': 'hitch',
  'meal-ready': 'step-in',
  'snack-crackers': 'guard',
  'snack-toffee': 'loop',
  'brew-calm': 'brew',
  'brew-fizz': 'splice',
  'brew-second-wind': 'rally',
};
export const buffs: ConditionDef[] = ([
  once('straight-story', 'The Straight Story', 'The next check gets +1, whoever attempts it.', { scope: 'check', mods: [{ k: 'checkPlus', trait: 'any', n: 1 }] }),
  once('fair-weather', 'Fair Weather', 'Next untangling: no weather, and you both start with 1 more Focus.', { mods: [{ k: 'noWeather' }, { k: 'startFocus', n: 1 }] }),
  once('patched', 'Patched', 'Next untangling: you both start with a bit of cover.', { mods: [{ k: 'startCover', power: 60 }] }),
  once('stamped-now', 'Stamped NOW', 'Next untangling: the first Slow skill each of you uses is Swift.', { mods: [{ k: 'speedUp', from: 'slow', to: 'swift', uses: 1 }] }),
  once('warm-supper', 'Warm Supper', 'Next untangling: you both start out Sipping.', { mods: [{ k: 'startStatus', id: 'sipping', turns: 2 }] }),
  { id: 'scouted', name: 'Scouted Ahead', desc: 'Two more rows of the map are filled in.', kind: 'buff' },
  meal('meal-hearty', 'Hearty Meal', 'Whole trip: a little cover at the start', { startCoverPct: 10 }),
  meal('meal-steady', 'Steady Meal', 'Whole trip: Poise comes back easier', { steadyPct: 15 }),
  meal('meal-cheerful', 'Cheerful Meal', 'Whole trip: a better Rally', { rallyPct: 15 }),
  meal('meal-bright', 'Bright Meal', 'Whole trip: a stronger first move', { firstHitPct: 15 }),
  meal('meal-sharp', 'Sharp Meal', 'Whole trip: marks cash in for more', { cashBonusPct: 10 }),
  meal('meal-ready', 'Ready Meal', 'Whole trip: one more Focus at the start', { startFocus: 1 }),
  once('snack-crackers', 'Salt Crackers', 'Next untangling: good cover at the start.', { perks: { startCoverPct: 20 } }),
  once('snack-toffee', 'Rope Toffee', 'Next untangling: a much stronger first move.', { perks: { firstHitPct: 40 } }),
  once('brew-calm', 'Calm Tea', 'Next untangling: Poise comes back much easier.', { perks: { steadyPct: 35 } }),
  once('brew-fizz', 'Loud Fizz', 'Next untangling: marks cash in for a lot more.', { perks: { cashBonusPct: 25 } }),
  once('brew-second-wind', 'Second-Wind Broth', 'Next untangling: a Rally brings back much more.', { perks: { rallyPct: 40 } }),
] satisfies ConditionDef[]).map((b) => ({ ...b, icon: `sk-${ICONS[b.id]!}` }));
