// The islands of the voyage. Flavour only: what a level contains belongs to the level set, so nothing here promises it.

export type LandmarkId = 'jetty' | 'kelp' | 'stair' | 'lighthouse' | 'arch' | 'lanterns' | 'garden' | 'reef';
export type ChapterTint =
  | 'primary-soft' | 'play-soft' | 'shell-soft' | 'pearl-soft' | 'accent-soft' | 'cove-soft' | 'together-soft' | 'adventure-soft';

export interface Chapter {
  name: string;
  /** Shown on the island's banner; at most 70 characters. */
  blurb: string;
  /** Shown once, when the island has been charted; at most 110 characters. */
  arrival: string;
  landmark: LandmarkId;
  tint: ChapterTint;
}

export const CHAPTERS: readonly Chapter[] = [
  {
    name: 'Pebble Landing', landmark: 'jetty', tint: 'shell-soft',
    blurb: 'Where every voyage starts: shallow, sunny, forgiving.',
    arrival: 'Feet wet, pockets full of glass. Not a bad first day at sea.',
  },
  {
    name: 'Kelpwick Shoals', landmark: 'kelp', tint: 'cove-soft',
    blurb: 'Green water, slow tides, something always tickling your toes.',
    arrival: 'The kelp waved you through. It does that for people it likes.',
  },
  {
    name: 'The Sandbar Stair', landmark: 'stair', tint: 'accent-soft',
    blurb: 'A staircase the tide builds and unbuilds twice a day.',
    arrival: 'Top of the stair. The view is mostly more sea, and it is lovely.',
  },
  {
    name: 'Barnacle Row', landmark: 'lighthouse', tint: 'adventure-soft',
    blurb: 'A crusty old harbour wall with opinions.',
    arrival: 'The barnacles have agreed to let you pass. Grudgingly.',
  },
  {
    name: 'Anchor Deep', landmark: 'reef', tint: 'primary-soft',
    blurb: 'Dark, calm water. Things sink here on purpose.',
    arrival: 'Somewhere below, a great many anchors are having a rest.',
  },
  {
    name: 'Lantern Rocks', landmark: 'lanterns', tint: 'shell-soft',
    blurb: 'Somebody keeps these lit. Nobody knows who.',
    arrival: 'The lanterns flickered twice as you left. Probably a goodbye.',
  },
  {
    name: 'Whistling Arch', landmark: 'arch', tint: 'pearl-soft',
    blurb: 'The wind plays one note here, very confidently.',
    arrival: 'You sailed through the arch and the note changed. Just for you two.',
  },
  {
    name: 'Thriftbloom Garden', landmark: 'garden', tint: 'together-soft',
    blurb: 'Pink flowers on bare rock, thriving out of sheer stubbornness.',
    arrival: 'You left with a petal in the sail and a reason to come back in spring.',
  },
  {
    name: 'Hushlight Point', landmark: 'lighthouse', tint: 'play-soft',
    blurb: 'A lighthouse that dims itself while the gulls are asleep.',
    arrival: 'The light winked once: all clear ahead, and please keep your voices down.',
  },
  {
    name: 'Moonwake Reef', landmark: 'reef', tint: 'pearl-soft',
    blurb: 'The last island before the map runs out of ink.',
    arrival: 'The chart ends here. The sea, happily, does not.',
  },
];

const LANDMARK_ORDER: readonly LandmarkId[] = ['garden', 'arch', 'lanterns', 'stair', 'kelp', 'jetty', 'reef', 'lighthouse'];
const TINT_ORDER: readonly ChapterTint[] = ['cove-soft', 'accent-soft', 'primary-soft', 'shell-soft', 'together-soft', 'pearl-soft', 'adventure-soft', 'play-soft'];

/** Island c (0-based) of the campaign. Islands beyond the written ones are named, numbered and tinted by position. */
export function chapterInfo(c: number): Chapter {
  if (CHAPTERS[c]) return CHAPTERS[c];
  return {
    name: `Uncharted Isle ${c + 1}`,
    blurb: 'Not on any map but yours.',
    arrival: 'Somebody should name this place properly. You two, for instance.',
    landmark: LANDMARK_ORDER[c % LANDMARK_ORDER.length],
    tint: TINT_ORDER[c % TINT_ORDER.length],
  };
}

export const OPEN_SEA_INFO: Chapter = {
  name: 'Open Sea',
  blurb: 'No islands, no edges. Just the two of you and the tide.',
  arrival: 'Every island charted. The Open Sea starts here.',
  landmark: 'arch',
  tint: 'primary-soft',
};

export const ALL_CHARTED = 'Every island charted. The Open Sea starts here.';
export const ALL_CHARTED_CAPPED = 'Every island charted. More sea is on its way.';
