// Where a line goes in the water. Ids are forever.
import type { OddityDef, SpotDef } from '../model';

export const SPOTS: readonly SpotDef[] = [
  {
    id: 'bollard-end', name: 'The Bollard End', regionId: 'pebble-harbor', needs: 'ch0',
    blurb: 'Three planks, one bollard, and a view of everybody else working.', bycatch: ['kelp-frond', 'sea-fennel'], oddity: 'odd-sock',
  },
  {
    id: 'shade-pool', name: 'The Shade Pool', regionId: 'greenhush', needs: 'ch1',
    blurb: 'Green all the way down. The light comes in by appointment.', bycatch: ['kelp-frond', 'kettle-moss'], oddity: 'left-gardening-glove',
  },
  {
    id: 'quiet-jetty', name: 'The Quiet Jetty', regionId: 'the-mutterings', needs: 'ch2',
    blurb: 'Speak softly. The marsh takes minutes.', bycatch: ['salt-plum', 'reed-sugar'], oddity: 'umbrella-handle',
  },
];

export const ODDITIES: readonly OddityDef[] = [
  {
    id: 'odd-sock', spot: 'bollard-end', name: 'Odd Sock', art: 'sock', owner: 'sock-drawer',
    desc: 'Left foot. Good condition. Somebody has the other one.', hint: 'Not a fish. It is quite sure about that.',
  },
  {
    id: 'left-gardening-glove', spot: 'shade-pool', name: 'Left Gardening Glove', art: 'glove', owner: 'greenhush-gardener',
    desc: 'Still holding the shape of a very important trowel.', hint: 'Green fingers. The rest is elsewhere.',
  },
  {
    id: 'umbrella-handle', spot: 'quiet-jetty', name: 'Umbrella Handle', art: 'handle', owner: 'mutterings-commuter',
    desc: 'The rest of the umbrella is pursuing other interests.', hint: 'Something here was put down for a moment.',
  },
];
