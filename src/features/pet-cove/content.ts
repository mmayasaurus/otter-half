// Written content for the Float (spec section 6). All original; typed arrays plus the small pure pickers
// that choose among them. No React here.
import { hash32 } from './hash';
import type { TinyId } from './types';

// ---- 6.1 otter name suggestions ---------------------------------------------------------------------------
export const OTTER_NAMES: readonly string[] = [
  'Mossy', 'Biscuit', 'Tumble', 'Fennel', 'Pipit', 'Bobbin', 'Sorrel', 'Drizzle',
  'Nib', 'Clover', 'Pebble', 'Wren', 'Thistle', 'Tansy', 'Sprig', 'Minnow',
  'Bracken', 'Puddle', 'Nutmeg', 'Tuppence', 'Rumple', 'Barley', 'Dumpling', 'Skerry',
];

/** The suggestion for a member, and the next ones as they press shuffle. Deterministic per member. */
export function suggestName(memberId: string, turn = 0): string {
  const start = hash32('name:' + memberId) % OTTER_NAMES.length;
  return OTTER_NAMES[(start + turn * 7) % OTTER_NAMES.length];
}

// ---- 6.2 tiny things --------------------------------------------------------------------------------------
export type TinyCareKind = 'breath' | 'goal' | 'release' | 'grounding';
export interface TinyThing {
  id: TinyId;
  title: string;
  instruction: string;
  icon: string;
  /** 'pacer' runs the built-in breath; 'ring' runs a timed ring; 'tap' waits for one tap. */
  run: 'pacer' | 'ring' | 'tap';
  seconds: number;
  kind: TinyCareKind;
  note?: string;
}

export const TINY_THINGS: readonly TinyThing[] = [
  {
    id: 'breaths', title: 'Three slow breaths', icon: '💨', run: 'pacer', seconds: 30, kind: 'breath',
    instruction: 'In for four, out for six, three times. Your otter keeps the count.',
  },
  {
    id: 'sip', title: 'A sip of something', icon: '🫖', run: 'tap', seconds: 0, kind: 'goal',
    instruction: "Water, tea, whatever's near. Tap when it's down.",
  },
  {
    id: 'shoulders', title: 'Drop your shoulders', icon: '🪢', run: 'ring', seconds: 10, kind: 'release',
    instruction: 'Up to your ears. Hold. And let them fall. Twice.', note: 'Seated is fine.',
  },
  {
    id: 'notice', title: 'One nice thing in sight', icon: '👀', run: 'tap', seconds: 0, kind: 'grounding',
    instruction: "Look around. Find one thing you like the look of. Tap when you've got it.",
  },
];

export function tinyThing(id: TinyId): TinyThing {
  return TINY_THINGS.find((t) => t.id === id) ?? TINY_THINGS[0];
}

// ---- 6.3 scene flavour captions ---------------------------------------------------------------------------
export type CapTime = 'dawn' | 'day' | 'dusk' | 'night';
export type CapWeather = 'clear' | 'mist' | 'drizzle' | 'snow' | 'glimmer';
export type CapTide = 'low' | 'mid' | 'high';
export interface SceneCaption {
  text: string;
  timeOfDay?: CapTime;
  weather?: CapWeather;
  tide?: CapTide;
  /** weathers this line would contradict */
  not?: readonly CapWeather[];
  /** first and last hour it is true in; the pair may run past midnight */
  hours?: readonly [number, number];
}

/** No sun, moon or stars to be seen. */
const DULL: readonly CapWeather[] = ['mist', 'drizzle', 'snow'];

export const SCENE_CAPTIONS: readonly SceneCaption[] = [
  // dawn
  { timeOfDay: 'dawn', text: 'First light. The kelp is doing its slow morning stretch.' },
  { timeOfDay: 'dawn', text: 'Dawn. The water is still deciding what colour to be.' },
  { timeOfDay: 'dawn', text: 'Early. Even the gulls are whispering.' },
  { timeOfDay: 'dawn', weather: 'clear', text: 'Pink sky, flat water. A very good hour for floating.' },
  { timeOfDay: 'dawn', weather: 'mist', text: 'Morning mist. The far rocks have gone for a lie-in.' },
  { timeOfDay: 'dawn', tide: 'low', not: DULL, text: 'Dawn and a low tide. The rock pools get the sunrise first.' },
  { timeOfDay: 'dawn', tide: 'high', text: 'Dawn on a full tide. The kelp tops are just peeking through.' },
  // day
  { timeOfDay: 'day', weather: 'clear', hours: [11, 13], text: 'Midday. Paws up, sun on the pads.' },
  { timeOfDay: 'day', not: DULL, text: 'Broad daylight. Nothing to do and all day to do it in.' },
  { timeOfDay: 'day', not: DULL, text: "Bright water. The Float is drifting about a paw's width an hour." },
  { timeOfDay: 'day', hours: [12, 16], not: DULL, text: 'Afternoon. The kelp is throwing small green shadows.' },
  { timeOfDay: 'day', weather: 'mist', text: 'Daytime mist. The sun is a pale coin somewhere up there.' },
  { timeOfDay: 'day', weather: 'drizzle', text: 'A soft daytime drizzle. The whole Float smells of rain.' },
  { timeOfDay: 'day', tide: 'low', hours: [11, 13], text: 'Low water at midday. A good time to count the sea stars.' },
  { timeOfDay: 'day', tide: 'high', not: DULL, text: 'High tide in full sun. The Float rides up near the sky.' },
  // dusk
  { timeOfDay: 'dusk', text: 'Lantern-coloured water. Nobody is in a hurry.' },
  { timeOfDay: 'dusk', text: 'Dusk. The day is putting itself away, one colour at a time.' },
  { timeOfDay: 'dusk', not: DULL, text: 'The light has gone gold and sideways.' },
  { timeOfDay: 'dusk', weather: 'clear', text: 'Clear dusk. The first star is early and pleased about it.' },
  { timeOfDay: 'dusk', weather: 'mist', text: 'Evening mist. The lanterns have little halos.' },
  { timeOfDay: 'dusk', weather: 'drizzle', text: 'Drizzle at dusk. Every drop lands with its own tiny ring.' },
  { timeOfDay: 'dusk', tide: 'low', text: 'Low tide at dusk. The wet rocks are holding on to the last light.' },
  // night
  { timeOfDay: 'night', text: 'Night on the Float. The kelp keeps hold of everything.' },
  { timeOfDay: 'night', text: 'Dark water, slow swell. The Float rocks like a held breath.' },
  { timeOfDay: 'night', hours: [22, 4], not: DULL, text: 'Late. The stars are out and so, briefly, is a crab.' },
  { timeOfDay: 'night', weather: 'clear', text: 'A clear night. More stars than anyone has names for.' },
  { timeOfDay: 'night', weather: 'mist', text: "Night mist. The world ends about three kelp fronds away, and that's fine." },
  { timeOfDay: 'night', weather: 'drizzle', text: 'Rain in the dark. It sounds like someone gently shuffling pebbles.' },
  { timeOfDay: 'night', tide: 'high', not: DULL, text: 'High tide by night. The moon path runs right up to the Float.' },
  { timeOfDay: 'night', weather: 'snow', text: 'Snow at night. The Float is the only dark thing in a pale world.' },
  // weather on its own
  { weather: 'glimmer', text: 'The water sparkles when stirred, so the otters keep stirring it.' },
  { weather: 'glimmer', text: 'New moon, bright water. Every ripple leaves a blue trail.' },
  { weather: 'mist', text: 'Mist on the Float. Sounds carry; so do whispers.' },
  { weather: 'drizzle', text: 'Drizzle on the kelp. Otters are waterproof and a bit smug about it.' },
  { weather: 'snow', text: 'Snow on the water, melting as it lands.' },
  { weather: 'snow', text: 'Snowflakes on whiskers. Extremely serious business.' },
  // tide on its own
  { tide: 'low', text: 'Low tide. The rocks are showing off their barnacles.' },
  { tide: 'high', text: 'High water. Everything floats a little taller.' },
  { tide: 'mid', text: "The tide is halfway to somewhere. It isn't saying where." },
  // anything
  { hours: [5, 11], text: 'The Float. Same kelp, new day.' },
];

/** How much likelier a line written for exactly this moment is than a more general one that is true as well. */
const CLOSEST = 6;

function isTrue(c: SceneCaption, now: { timeOfDay: CapTime; weather: CapWeather; tide: CapTide }, hour: number): boolean {
  if (c.timeOfDay && c.timeOfDay !== now.timeOfDay) return false;
  if (c.weather && c.weather !== now.weather) return false;
  if (c.tide && c.tide !== now.tide) return false;
  if (c.not?.includes(now.weather)) return false;
  if (!c.hours) return true;
  const [from, to] = c.hours;
  return from <= to ? hour >= from && hour <= to : hour >= from || hour <= to;
}

/**
 * The caption for the scene right now: a line whose keys all match, most often one of the most specific. The choice is
 * made by hash32(day + hour), so the line holds for an hour and both phones agree.
 */
export function pickCaption(
  now: { timeOfDay: CapTime; weather: CapWeather; tide: CapTide },
  dayKey: string,
  hour: number,
  captions: readonly SceneCaption[] = SCENE_CAPTIONS,
): string {
  // Specificity counts the remarkable keys: plain 'clear' weather and a 'mid' tide are the everyday defaults,
  // so a line written for them competes with the general lines for that hour instead of always winning.
  const score = (c: SceneCaption): number =>
    (c.timeOfDay ? 1 : 0) + (c.weather && c.weather !== 'clear' ? 1 : 0) + (c.tide && c.tide !== 'mid' ? 1 : 0);
  const fits = captions.filter((c) => isTrue(c, now, hour));
  if (fits.length === 0) return '';
  const best = Math.max(...fits.map(score));
  const pool = fits.flatMap((c) => Array.from({ length: score(c) === best ? CLOSEST : 1 }, () => c));
  return pool[hash32(dayKey + ':' + hour) % pool.length].text;
}

// ---- 6.4 First Paddle micro stories -----------------------------------------------------------------------
// Tokens: {name} {they} {them} {their} (filled by the otter kit's pronounFill) and {find} (filled here).
// Past tense, and never a be-verb straight after {they}, so every pronoun set reads correctly.
export const FIRST_PADDLE_STORIES: readonly (readonly [string, string, string])[] = [
  [
    '{name} paddled once round the point, just to see what was there.',
    'A gull was arguing with a rope. {name} stayed well out of it.',
    'On the way home {they} spotted {find} and tucked it under one arm for you.',
  ],
  [
    '{name} followed a ribbon of bubbles to the edge of the kelp.',
    'The bubbles turned out to be a very small crab with a lot to say.',
    '{name} listened politely, then brought you {find}.',
  ],
  [
    '{name} went looking for the exact place where the water turns from green to blue.',
    'It took three tries, because the place kept moving.',
    "Somewhere in between, {find} floated past. Now it's yours.",
  ],
  [
    '{name} set out to count the rocks past the point and got as far as four.',
    'The fifth rock blinked, said good morning and swam away.',
    'Under where it had sat, {name} found {find}. Finders, keepers, givers.',
  ],
  [
    '{name} rode the swell out to the big flat stone and lay on it like a rug.',
    'A cloud shaped like a fish went by. Then a fish shaped like a cloud.',
    "When the stone got chilly {they} slid off and landed next to {find}. It's for you.",
  ],
  [
    '{name} tried a new stroke: mostly tail, some paw, a lot of confidence.',
    'It worked well enough to reach the far kelp and startle one shrimp.',
    'Tangled in that kelp was {find}, and {name} paddled it all the way home.',
  ],
];

export function storyIdFor(memberId: string): number {
  return hash32(memberId) % FIRST_PADDLE_STORIES.length;
}

/** The three beats with {find} filled; {name} and pronoun tokens are left for pronounFill. */
export function storyBeats(storyId: number, findPhrase: string): [string, string, string] {
  const story = FIRST_PADDLE_STORIES[((storyId % FIRST_PADDLE_STORIES.length) + FIRST_PADDLE_STORIES.length) % FIRST_PADDLE_STORIES.length];
  return [story[0], story[1], story[2].replace('{find}', findPhrase)];
}

// ---- 6.5 neighbour notes for a neighbour-picked welcome parcel ----------------------------------------------
export const NEIGHBOUR_WELCOME_NOTES: readonly string[] = [
  'Every new neighbour gets one. House rule. — Marigold',
  'Found this and thought of nobody in particular. Then you arrived. — Lodger',
  'Delivered with only a small splash. — Gust',
  'The nicest thing on the tideline this morning. It was always going to be yours. — Old Sunny',
];

export function neighbourNote(raftId: string): string {
  return NEIGHBOUR_WELCOME_NOTES[hash32('welcome-note:' + raftId) % NEIGHBOUR_WELCOME_NOTES.length];
}
