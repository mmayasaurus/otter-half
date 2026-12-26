// Who lives there: six to a spot. The mechanics are the catalog of the spec; ids are forever.
import type { SpeciesDef } from '../model';

export const SPECIES: readonly SpeciesDef[] = [
  // ---- The Bollard End
  {
    id: 'harbor-dab', spot: 'bollard-end', name: 'Harbor Dab', rarity: 'common', zone: 'near', time: 'any', tell: 'tug', pattern: 'drifter', fight: 1, mm: [140, 320],
    desc: 'Flat, calm, and present. The harbor\'s most reliable resident.', hint: 'Lives where you would expect. Close in.',
    art: { body: 'flat', tail: 'fan', fin: 'low', mark: 'spots', face: 'level', a: '#C99A5B', b: '#F0DDB4' },
  },
  {
    id: 'clerkfish', spot: 'bollard-end', name: 'Clerkfish', rarity: 'common', zone: 'middle', time: 'day', tell: 'tap', pattern: 'darter', fight: 1, mm: [90, 210],
    desc: 'Inspects the bait twice and files it under lunch.', hint: 'Keeps office hours, middle water.',
    art: { body: 'boxy', tail: 'fork', fin: 'low', mark: 'bars', face: 'stern', a: '#3E9C98', b: '#DDEFE6', extra: 'collar' },
  },
  {
    id: 'bollard-goby', spot: 'bollard-end', name: 'Bollard Goby', rarity: 'common', zone: 'near', time: 'dusk', tell: 'tap', pattern: 'sulker', fight: 1, mm: [50, 120],
    desc: 'Has lived beside the same bollard for years and considers it a career.', hint: 'Small. Close to the wall. Out around dusk.',
    art: { body: 'round', tail: 'fan', fin: 'spines', mark: 'plain', face: 'sleepy', a: '#B5533C', b: '#F2C9A6' },
  },
  {
    id: 'ferry-mullet', spot: 'bollard-end', name: 'Ferry Mullet', rarity: 'uncommon', zone: 'middle', time: 'early', tell: 'drift', pattern: 'drifter', fight: 2, mm: [280, 520],
    desc: 'Crosses the harbor on the hour, whether or not anybody got on.', hint: 'First crossing of the morning, middle lane.',
    art: { body: 'long', tail: 'fork', fin: 'low', mark: 'rope', face: 'level', a: '#5E8FA3', b: '#E9EEE6' },
  },
  {
    id: 'ropeback-wrasse', spot: 'bollard-end', name: 'Ropeback Wrasse', rarity: 'uncommon', zone: 'far', time: 'day', tell: 'tug', pattern: 'sulker', fight: 2, mm: [220, 450],
    desc: 'Coils itself neatly at the end of every day. Asks that you do the same.', hint: 'A long cast in good daylight. Mind the coils.',
    art: { body: 'round', tail: 'fan', fin: 'sail', mark: 'rope', face: 'surprised', a: '#D98A2B', b: '#F6E3B8' },
  },
  {
    id: 'lamp-whiting', spot: 'bollard-end', name: 'Lamp Whiting', rarity: 'shy', zone: 'far', time: 'night', tell: 'hush', pattern: 'diver', fight: 3, mm: [300, 610],
    desc: 'Comes up to check whether the light was left on.', hint: 'Far out, after dark, and very quiet about it.',
    art: { body: 'slim', tail: 'fork', fin: 'sail', mark: 'lamp', face: 'sleepy', a: '#7C93A8', b: '#F4F1E2' },
  },
  // ---- The Shade Pool
  {
    id: 'kelp-dawdler', spot: 'shade-pool', name: 'Kelp Dawdler', rarity: 'common', zone: 'near', time: 'day', tell: 'drift', pattern: 'drifter', fight: 1, mm: [110, 260],
    desc: 'Was on its way somewhere. Is now on its way with you.', hint: 'Sideways, unhurried, near the bank.',
    art: { body: 'slim', tail: 'ribbon', fin: 'low', mark: 'moss', face: 'sleepy', a: '#5E8F4E', b: '#DCE6B4' },
  },
  {
    id: 'hedge-blenny', spot: 'shade-pool', name: 'Hedge Blenny', rarity: 'common', zone: 'middle', time: 'any', tell: 'tap', pattern: 'darter', fight: 2, mm: [60, 140],
    desc: 'Trims one hedge, admires it, and moves on to the next.', hint: 'Quick, tidy, and busy at all hours.',
    art: { body: 'long', tail: 'fan', fin: 'spines', mark: 'spots', face: 'surprised', a: '#2F6B4F', b: '#E8C860' },
  },
  {
    id: 'moss-perch', spot: 'shade-pool', name: 'Moss Perch', rarity: 'common', zone: 'middle', time: 'early', tell: 'tug', pattern: 'sulker', fight: 1, mm: [170, 340],
    desc: 'Sat still one spring. The moss took it as an invitation.', hint: 'Up early, then back to sitting down.',
    art: { body: 'round', tail: 'fan', fin: 'sail', mark: 'moss', face: 'level', a: '#7A8B45', b: '#EFE6BE' },
  },
  {
    id: 'ribbon-loach', spot: 'shade-pool', name: 'Ribbon Loach', rarity: 'uncommon', zone: 'near', time: 'dusk', tell: 'hush', pattern: 'diver', fight: 2, mm: [200, 480],
    desc: 'Arrives gift-wrapped and will not say who it is from.', hint: 'Close in, when the green goes gold.',
    art: { body: 'eel', tail: 'ribbon', fin: 'low', mark: 'bars', face: 'level', a: '#E8C860', b: '#F7EBC0', extra: 'whiskers' },
  },
  {
    id: 'greenhush-bream', spot: 'shade-pool', name: 'Greenhush Bream', rarity: 'uncommon', zone: 'far', time: 'day', tell: 'tug', pattern: 'sulker', fight: 3, mm: [260, 500],
    desc: 'Broad, green, and in favor of long lunches. Bring your own.', hint: 'Far side of the pool, middle of the day.',
    art: { body: 'flat', tail: 'fork', fin: 'spines', mark: 'plain', face: 'stern', a: '#3F7F66', b: '#CFE3C4' },
  },
  {
    id: 'deacon-pike', spot: 'shade-pool', name: 'Deacon Pike', rarity: 'shy', zone: 'far', time: 'early', tell: 'drift', pattern: 'darter', fight: 4, mm: [480, 940],
    desc: 'Long, solemn, and disappointed in the current.', hint: 'Early, far, and larger than it sounds.',
    art: { body: 'long', tail: 'fork', fin: 'spines', mark: 'bars', face: 'stern', a: '#1F3F66', b: '#D8DFD0', extra: 'brow' },
  },
  // ---- The Quiet Jetty
  {
    id: 'murmur-smelt', spot: 'quiet-jetty', name: 'Murmur Smelt', rarity: 'common', zone: 'near', time: 'night', tell: 'tap', pattern: 'darter', fight: 1, mm: [70, 160],
    desc: 'Says one thing, very softly, and then says it again.', hint: 'Close by after dark. Listen for the small talk.',
    art: { body: 'slim', tail: 'fork', fin: 'low', mark: 'plain', face: 'surprised', a: '#8E9BB8', b: '#EEF0F4' },
  },
  {
    id: 'market-flounder', spot: 'quiet-jetty', name: 'Market Flounder', rarity: 'common', zone: 'middle', time: 'dusk', tell: 'tug', pattern: 'drifter', fight: 2, mm: [180, 400],
    desc: 'Lies flat on the good spot until the stalls close.', hint: 'Middle water, as the lamps are being lit.',
    art: { body: 'flat', tail: 'fan', fin: 'sail', mark: 'bars', face: 'surprised', a: '#9A7FB0', b: '#EFE3EC' },
  },
  {
    id: 'whiskered-pout', spot: 'quiet-jetty', name: 'Whiskered Pout', rarity: 'common', zone: 'near', time: 'any', tell: 'drift', pattern: 'sulker', fight: 2, mm: [150, 330],
    desc: 'Not cross. That is simply where the face ended up.', hint: 'Near the posts at any hour, looking unimpressed.',
    art: { body: 'round', tail: 'fork', fin: 'low', mark: 'spots', face: 'stern', a: '#6E6A8E', b: '#E5D9C6', extra: 'whiskers' },
  },
  {
    id: 'lantern-gurnard', spot: 'quiet-jetty', name: 'Lantern Gurnard', rarity: 'uncommon', zone: 'middle', time: 'night', tell: 'hush', pattern: 'diver', fight: 3, mm: [210, 420],
    desc: 'Walks the marsh floor at night with a light, checking the locks.', hint: 'A small yellow glow, middle water, late.',
    art: { body: 'boxy', tail: 'fan', fin: 'spines', mark: 'lamp', face: 'level', a: '#4C5870', b: '#F0E27A' },
  },
  {
    id: 'hearsay-herring', spot: 'quiet-jetty', name: 'Hearsay Herring', rarity: 'uncommon', zone: 'far', time: 'dusk', tell: 'tap', pattern: 'darter', fight: 3, mm: [190, 310],
    desc: 'Heard there was bait. Told everyone. Came alone.', hint: 'Follows rumors at dusk. Cast far.',
    art: { body: 'slim', tail: 'fork', fin: 'low', mark: 'spots', face: 'surprised', a: '#5D7FA0', b: '#E6EBDD' },
  },
  {
    id: 'alderman-eel', spot: 'quiet-jetty', name: 'Alderman Eel', rarity: 'shy', zone: 'far', time: 'night', tell: 'hush', pattern: 'sulker', fight: 4, mm: [600, 1180],
    desc: 'Has served on every committee in the Mutterings. Moves accordingly.', hint: 'Late, distant, in no rush at all.',
    art: { body: 'eel', tail: 'none', fin: 'sail', mark: 'plain', face: 'stern', a: '#3B3F5C', b: '#B9A6D9', extra: 'collar' },
  },
];
