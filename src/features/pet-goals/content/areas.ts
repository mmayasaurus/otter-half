// The eight areas of a life, as kelp patches. Bundled constants; an item belongs to at most one of them.

export type AreaId = 'body' | 'rest' | 'mind' | 'home' | 'connection' | 'play' | 'work' | 'outside';

/** The little thing the otter surfaces with after a dive in that area. */
export type FindId = 'urchin' | 'pebble' | 'sea-glass' | 'snail' | 'twin-clam' | 'kelp-bulb' | 'limpet' | 'feather' | 'clam';

export interface Area {
  id: AreaId;
  name: string;
  emoji: string;
  find: FindId;
  /** how the find reads aloud: "an urchin" */
  findName: string;
  blurb: string;
}

export const AREAS: readonly Area[] = [
  {
    id: 'body', name: 'Body', emoji: '🤸', find: 'urchin', findName: 'an urchin',
    blurb: 'Moving, stretching, drinking, eating. Whatever keeps your particular body ticking along.',
  },
  {
    id: 'rest', name: 'Rest', emoji: '🌙', find: 'pebble', findName: 'a smooth pebble',
    blurb: 'Sleep, pauses and doing nothing on purpose. Otters spend half the day floating.',
  },
  {
    id: 'mind', name: 'Mind', emoji: '🫧', find: 'sea-glass', findName: 'a piece of sea glass',
    blurb: "Noticing what's going on in there. Naming it, writing it, letting it settle.",
  },
  {
    id: 'home', name: 'Home', emoji: '🏠', find: 'snail', findName: 'a snail shell',
    blurb: 'Small acts of looking after wherever you live. One surface at a time.',
  },
  {
    id: 'connection', name: 'Connection', emoji: '🤝', find: 'twin-clam', findName: 'a twin clam',
    blurb: 'People. Friends, family, neighbours, your partner, and you.',
  },
  {
    id: 'play', name: 'Play', emoji: '🎈', find: 'kelp-bulb', findName: 'a kelp bulb',
    blurb: "Things done for no reason except that they're fun.",
  },
  {
    id: 'work', name: 'Work', emoji: '🧰', find: 'limpet', findName: 'a limpet',
    blurb: 'Paid work, study, caring, admin. The stuff that needs doing, made a little kinder.',
  },
  {
    id: 'outside', name: 'Outside', emoji: '🌤️', find: 'feather', findName: 'a feather',
    blurb: 'Air, sky, weather, growing things. A window counts.',
  },
];

export const AREA_IDS: readonly AreaId[] = AREAS.map((a) => a.id);

export function isAreaId(value: unknown): value is AreaId {
  return typeof value === 'string' && (AREA_IDS as readonly string[]).includes(value);
}

export function areaOf(id: string | null | undefined): Area | undefined {
  return AREAS.find((a) => a.id === id);
}

/** The find for an area id; goals with no area bring up a plain clam. */
export function findFor(areaId: string | null | undefined): { find: FindId; findName: string } {
  const area = areaOf(areaId);
  return area ? { find: area.find, findName: area.findName } : { find: 'clam', findName: 'a clam' };
}

/** Icon used when a goal has neither its own emoji nor an area. */
export const DEFAULT_ICON = '🐚';
