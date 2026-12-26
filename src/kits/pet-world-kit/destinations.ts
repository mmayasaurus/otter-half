// The eight places worth paddling to in v1. Pure data.
import { POSTCARD_OF, SIDE_FINDS } from './goodsLinks';
import type { Destination } from './types';

type Row = Omit<Destination, 'postcardItemId' | 'sideFinds'>;

const ROWS: Row[] = [
  {
    id: 'cove-edge', order: 1, name: "Cove's Edge", inText: "Cove's Edge", habitat: 'home-shallows',
    blurb: 'Where the home kelp thins out and the water starts to feel like somewhere else.',
    rumour: 'Just past the last stalk of home kelp. You can see it from the Float.',
    alt: 'Calm shallow water at the edge of a kelp bed, with a low headland and a warm sandy sky.',
    palette: { sky: '#F6DDB8', water: '#5FA7A3', accent: '#E8825A' },
    unlock: {},
    lengths: ['paddle', 'drift'],
    discoveries: [
      'ce-glass-bead', 'ce-kelp-knot', 'ce-sleeping-raft', 'ce-cork-pup', 'ce-last-stalk', 'ce-mirror-patch',
      'ce-sun-patch', 'ce-far-bell',
    ],
    neighbours: ['pilfer', 'gust', 'limpet-row'],
    factId: 'fact-kelp-wrap',
  },
  {
    id: 'tall-green', order: 2, name: 'The Tall Green', inText: 'the Tall Green', habitat: 'kelp-forest',
    blurb: 'Kelp from the floor to the ceiling, with the sun let in through the gaps.',
    rumour: 'Bramble mentions a place where the kelp goes up further than you can see.',
    alt: 'Tall kelp stalks rising through green water with shafts of gold light and small orange fish.',
    palette: { sky: '#CFE6C3', water: '#2F7A63', accent: '#F2C14E' },
    unlock: { stage: 'paddler' },
    lengths: ['paddle', 'drift', 'long'],
    discoveries: [
      'tg-tall-hall', 'tg-holdfast-flats', 'tg-canopy-bead', 'tg-stipe-flute', 'tg-orange-tenant',
      'tg-kelp-cradle', 'tg-green-rain', 'tg-creaking-stalks',
    ],
    neighbours: ['bramble', 'marigold', 'old-sunny'],
    factId: 'fact-three-layers',
  },
  {
    id: 'slowwater-slough', order: 3, name: 'Slowwater Slough', inText: 'Slowwater Slough', habitat: 'estuary',
    blurb: 'A long quiet arm of water where the eelgrass all leans one way.',
    rumour: 'Something upstream smells of mud and patience.',
    alt: 'A quiet grey-green channel between mud banks, with eelgrass leaning one way under a pale sky.',
    palette: { sky: '#DDE3DC', water: '#7FA79A', accent: '#B7C96B' },
    unlock: { coupleTides: 7 },
    lengths: ['paddle', 'drift', 'long'],
    discoveries: [
      'ss-pretend-eelgrass', 'ss-mud-slide', 'ss-loaned-feather', 'ss-reed-couch', 'ss-bib-visitor',
      'ss-sweet-seam', 'ss-low-mist', 'ss-bank-chuckle',
    ],
    neighbours: ['dabble', 'stilts', 'madam-tooth'],
    factId: 'fact-thirteen',
  },
  {
    id: 'clam-shallows', order: 4, name: 'Clam Shallows', inText: 'Clam Shallows', habitat: 'sand-flats',
    blurb: 'Sand flats a whisker deep. You find things here with your paws.',
    rumour: 'Gust says there is a beach that goes on after the water stops trying.',
    alt: 'Wide pale sand flats under a film of bright water, with ripples, small clam squirts and a far shore.',
    palette: { sky: '#F3E6C8', water: '#8CC7C1', accent: '#E9B78A' },
    unlock: { stage: 'pocketer' },
    lengths: ['paddle', 'drift'],
    discoveries: [
      'cs-clicking-sand', 'cs-squirt-field', 'cs-sand-dollar', 'cs-driftwood-spoon', 'cs-ripple-map',
      'cs-warm-pool', 'cs-walking-fog', 'cs-busy-plovers',
    ],
    neighbours: ['lodger', 'gust', 'travelers'],
    factId: 'fact-specialists',
  },
  {
    id: 'old-pilings', order: 5, name: 'The Old Pilings', inText: 'the Old Pilings', habitat: 'pier',
    blurb: 'A pier nobody uses, standing in the water like a row of very old teeth.',
    rumour: 'Pilfer keeps turning up with buttons. Buttons come from somewhere.',
    alt: 'A row of weathered, barnacled pier posts standing in teal water under a rusty evening sky.',
    palette: { sky: '#E7CFC0', water: '#4E8588', accent: '#B5673E' },
    unlock: { coupleTides: 21 },
    lengths: ['drift', 'long'],
    discoveries: [
      'op-anchor-button', 'op-knotted-rope', 'op-pebble-juggler', 'op-barnacle-choir', 'op-under-deck',
      'op-last-ladder', 'op-plank-rain', 'op-humming-post',
    ],
    neighbours: ['quill', 'pilfer', 'inkwell'],
    factId: 'fact-comeback',
  },
  {
    id: 'mussel-steps', order: 6, name: 'Mussel Steps', inText: 'Mussel Steps', habitat: 'reef',
    blurb: 'A reef that goes down like a staircase, with the swell coming up to meet it.',
    rumour: 'Past the point, the sea makes a sound like applause.',
    alt: 'Dark stepped rock crusted with mussels, with white spray where the blue swell climbs it.',
    palette: { sky: '#C9DCE8', water: '#3E7F9C', accent: '#34466B' },
    unlock: { stage: 'forager' },
    lengths: ['drift', 'long'],
    discoveries: [
      'ms-anvil-stone', 'ms-purple-shard', 'ms-anemone-row', 'ms-spray-crab', 'ms-seventh-step',
      'ms-spout-hole', 'ms-salt-rainbow', 'ms-applause',
    ],
    neighbours: ['beeline', 'limpet-row', 'old-sunny'],
    factId: 'fact-dive-depth',
  },
  {
    id: 'hush-grotto', order: 7, name: 'Hush Grotto', inText: 'Hush Grotto', habitat: 'sea-cave',
    blurb: 'A sea cave whose door only opens at the lowest tides. Every sound in it is polite.',
    rumour: 'There is a gap in the cliff that is only a gap twice a moon.',
    alt: 'The inside of a dark sea cave: a rock arch over still teal water, with pale drips and soft rings.',
    palette: { sky: '#2B3550', water: '#1F5560', accent: '#9FE3D0' },
    unlock: { coupleTides: 35, tide: 'low-low' },
    lengths: ['paddle', 'drift'],
    discoveries: [
      'hg-late-echo', 'hg-echo-shell', 'hg-drip-clock', 'hg-ceiling-pool', 'hg-pale-shrimp',
      'hg-sleeping-bats', 'hg-cave-breath', 'hg-moon-door',
    ],
    neighbours: ['inkwell', 'barnaby', 'fizz'],
    factId: 'fact-eyes-covered',
  },
  {
    id: 'glimmer-bight', order: 8, name: 'Glimmer Bight', inText: 'Glimmer Bight', habitat: 'bay',
    blurb: 'A sheltered bay where the night water lights up when you stir it.',
    rumour: 'On dark nights something offshore is glowing, and it is not the moon.',
    alt: 'A sheltered bay at night, dark blue water scattered with blue-green sparks under a starry sky.',
    palette: { sky: '#1E2A4A', water: '#16395A', accent: '#7FF0E0' },
    unlock: { coupleTides: 50, season: ['welling', 'longlight', 'gathering'] },
    lengths: ['drift', 'long'],
    discoveries: [
      'gb-stirred-stars', 'gb-glow-comb', 'gb-moon-jelly', 'gb-night-heron', 'gb-still-middle',
      'gb-shelf-of-light', 'gb-float-glass', 'gb-far-singing',
    ],
    neighbours: ['bramble', 'stilts', 'fizz', 'travelers'],
    factId: 'fact-fifty',
  },
];

export const DESTINATIONS: Destination[] = /* @__PURE__ */ ROWS.map((row) => {
  const d: Destination = { ...row, sideFinds: [...(SIDE_FINDS[row.id] ?? [])] };
  const postcard = POSTCARD_OF[row.id];
  if (postcard) d.postcardItemId = postcard;
  return d;
});

const BY_ID = /* @__PURE__ */ new Map(/* @__PURE__ */ DESTINATIONS.map((d) => [d.id, d]));

/** Throws on an unknown id. */
export function destination(id: string): Destination {
  const d = BY_ID.get(id);
  if (!d) throw new Error(`pet-world-kit: unknown destination "${id}"`);
  return d;
}

export function hasDestination(id: string): boolean {
  return BY_ID.has(id);
}
