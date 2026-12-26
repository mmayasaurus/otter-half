// The thirteen hidden coves and the pure rules that move them forward. Chapter 2 is defined but never found in v1.
import { COVE_ITEMS } from './goodsLinks';
import type { CoveRow, CoveState, HiddenCove } from './types';

type Row = Omit<HiddenCove, 'itemSet' | 'order'>;

const ROWS: Row[] = [
  {
    id: 'thimble-cove', name: 'Thimble Cove', chapter: 1, need: { coupleTides: 20 },
    cousin: { name: 'Rill', species: 'North American river otter', blurb: 'Builds slides, then improves them, then tests them again. Says "hah!" when surprised.' },
    foundLine: 'A reed boat the size of a thimble washed up with a note in it: SOMEONE IS STILL HERE. Signed with a muddy pawprint.',
    revivedLine: 'Thimble Cove has kelp again. Rill has sent a slide, some assembly required.',
  },
  {
    id: 'lantern-notch', name: 'Lantern Notch', chapter: 1, need: { discoveries: 16 },
    cousin: { name: 'Sorrel', species: 'Eurasian otter', blurb: 'Keeps a couch of reeds and a tidy holt. Will offer you the dry end.' },
    foundLine: 'After dark there is a light in a gap in the cliffs that was not there before. It blinks twice, waits, and blinks twice again.',
    revivedLine: 'Lantern Notch is lit from end to end. Sorrel has put out a second cushion and will not say who it is for. It is for you.',
  },
  {
    id: 'kettle-bay', name: 'Kettle Bay', chapter: 1, need: { coupleTides: 45, discoveries: 32 },
    cousin: { name: 'Tumble', species: 'Asian small-clawed otter', blurb: 'Juggles three pebbles and an opinion. Has never dropped the opinion.' },
    foundLine: 'Three warm pebbles arrived on the same wave, one after another, evenly spaced. Somebody out there is showing off.',
    revivedLine: 'Kettle Bay is steaming nicely. Tumble has sent three pebbles and a stove, and kept the fourth pebble to practise with.',
  },
  {
    id: 'sister-rocks', name: 'Sister Rocks', chapter: 2, need: { coupleTides: 70, sketches: 6 },
    cousin: { name: 'The Fairweathers', species: 'smooth-coated otter family', blurb: 'They fish together, all talking. Somebody always knows where the others are.' },
    foundLine: 'Two rocks lean together offshore, and from between them comes the sound of a whole family agreeing loudly.',
    revivedLine: 'Sister Rocks is full again. The Fairweathers saved two places at the end of the row.',
  },
  {
    id: 'fern-landing', name: 'Fern Landing', chapter: 2, need: { discoveries: 48 },
    cousin: { name: 'The Choristers', species: 'giant otter family', blurb: 'Six voices, one tune, very long tails. They sing before breakfast.' },
    foundLine: 'A fern leaf as long as an otter drifted in, folded like a letter, still humming.',
    revivedLine: 'Fern Landing is green to the waterline. The Choristers have written you into the second verse.',
  },
  {
    id: 'whistle-gap', name: 'Whistle Gap', chapter: 2, need: { coupleTides: 100 },
    cousin: { name: 'Brisk', species: 'marine otter', blurb: 'Small, salty and fond of loud surf. Rarely seen. Often heard.' },
    foundLine: 'The wind found a gap in the outer rocks and whistled through it. Then somebody whistled back.',
    revivedLine: 'Whistle Gap is open. Brisk waved once from the surf, which is a speech, by local standards.',
  },
  {
    id: 'driftwood-bar', name: 'Driftwood Bar', chapter: 2, need: { sketches: 12 },
    cousin: { name: 'Lazo', species: 'neotropical otter', blurb: 'Carves driftwood, slowly. Every piece turns into a fish in the end.' },
    foundLine: 'A piece of driftwood came in with a very small door carved in it. The door opens.',
    revivedLine: 'Driftwood Bar has a jetty now. Lazo carved your names under it, where only swimmers will see.',
  },
  {
    id: 'moon-shelf', name: 'Moon Shelf', chapter: 2, need: { coupleTides: 130 },
    cousin: { name: 'Pip', species: 'spotted-necked otter', blurb: 'Spots at the throat, stars overhead. Keeps careful notes on both.' },
    foundLine: 'At full moon a ledge shows under the water that is not there at any other time. Somebody has left a cup on it.',
    revivedLine: 'Moon Shelf holds the light all night now. Pip has added you to the star chart, near the top.',
  },
  {
    id: 'two-stone-inlet', name: 'Two-Stone Inlet', chapter: 2, need: { discoveries: 64 },
    cousin: { name: 'Marl', species: 'African clawless otter', blurb: 'The cleverest fingers on any coast. Can fold a leaf into a smaller leaf.' },
    foundLine: 'Two flat stones, balanced, at the mouth of an inlet. They were not balanced yesterday.',
    revivedLine: 'Two-Stone Inlet is a three-stone inlet now. Marl said it had been waiting for one from you.',
  },
  {
    id: 'greywater-nook', name: 'Greywater Nook', chapter: 2, need: { coupleTides: 170 },
    cousin: { name: 'Sleet', species: 'southern river otter', blurb: 'Likes rain, likes trees, likes rain on trees. Says little and means it.' },
    foundLine: 'There is a corner of the coast where it is always just about to rain. Today a pawprint was in it.',
    revivedLine: 'Greywater Nook has moss on every stone. Sleet nodded at it, and then, after some thought, at you.',
  },
  {
    id: 'singing-sands', name: 'Singing Sands', chapter: 2, need: { sketches: 20 },
    cousin: { name: 'Whisk', species: 'hairy-nosed otter', blurb: 'The softest nose in the family. Easily found by it. Rarely found otherwise.' },
    foundLine: 'The dunes hummed one note at dusk, and a line of small tracks went over the top and did not come down.',
    revivedLine: 'Singing Sands is in tune. Whisk came all the way down the dune to say so.',
  },
  {
    id: 'far-holt', name: 'Far Holt', chapter: 2, need: { coupleTides: 220 },
    cousin: { name: 'Umber', species: 'Congo clawless otter', blurb: 'Lives further than anybody and has the kettle on anyway.' },
    foundLine: 'A map arrived with only one thing drawn on it, a long way past the edge, and the word: here.',
    revivedLine: 'Far Holt is not so far now. Umber has worn a path from the other end.',
  },
  {
    id: 'last-light-cove', name: 'Last Light Cove', chapter: 2, need: { coupleTides: 300 },
    cousin: { name: 'The Shaggy Crowd', species: 'northern sea otters', blurb: 'Enormous, unhurried, and extremely good at napping in a row.' },
    foundLine: 'Where the sun goes down there is one more cove. You can see it for a minute each evening. There are shapes in it, floating.',
    revivedLine: 'Last Light Cove has kelp to the horizon. The Shaggy Crowd shuffled along the raft and left a gap exactly two otters wide.',
  },
];

export const HIDDEN_COVES: HiddenCove[] = /* @__PURE__ */ ROWS.map((row, i) => ({ ...row, order: i + 1, itemSet: [...(COVE_ITEMS[row.id] ?? [])] }));

/** Tides together at which word of the first cove arrives. */
export const FIRST_COVE_TIDES = 10;

export interface Counts { coupleTides: number; discoveries: number; sketches: number }
const KEYS = ['coupleTides', 'discoveries', 'sketches'] as const;

export function coveProgress(cove: HiddenCove, counts: Counts): CoveRow['progress'] {
  return KEYS.flatMap((key) => {
    const need = cove.need[key];
    return need === undefined ? [] : [{ key, have: counts[key], need }];
  });
}

export const needsMet = (cove: HiddenCove, counts: Counts): boolean => coveProgress(cove, counts).every((p) => p.have >= p.need);

/**
 * What the counts allow right now: the coves that become found (at most one, since each waits for the one before
 * it to be revived) and the found ones that are ready to be revived.
 */
export function evaluateCoves(rows: Pick<CoveRow, 'id' | 'state'>[], counts: Counts): { toFind: string[]; ready: string[] } {
  const stateOf = new Map<string, CoveState>(rows.map((r) => [r.id, r.state]));
  const toFind: string[] = [];
  const ready: string[] = [];
  HIDDEN_COVES.forEach((cove, i) => {
    const state = stateOf.get(cove.id) ?? 'unknown';
    if (state === 'found' && needsMet(cove, counts)) ready.push(cove.id);
    if (state !== 'unknown' || cove.chapter !== 1) return;
    const before = HIDDEN_COVES[i - 1];
    if (before ? stateOf.get(before.id) === 'revived' : counts.coupleTides >= FIRST_COVE_TIDES) toFind.push(cove.id);
  });
  return { toFind, ready };
}
