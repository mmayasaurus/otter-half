// The twelve satchel items: story props, never goods. They cost nothing and are never used up.
import type { CrewMember, MemberId, PronounSet, SatchelItem, SatchelItemId } from './types';

export const SATCHEL_ITEMS: SatchelItem[] = [
  {
    id: 'spare-pebble', name: 'Spare Pebble', inText: 'the spare pebble', icon: '🪨', fromCoupleTides: 0,
    blurb: 'Not the keepstone. The other one. For tapping things.',
    steers: 'Good for finding things you can hold.', steer: { kind: 'object' },
    tripLine: '{packer} tapped three rocks with {item}. Two sounded like rocks. One sounded like it knew something.',
    homeLine: '{packer} put {item} on the shelf, slightly more travelled.',
  },
  {
    id: 'bulb-lantern', name: 'Kelp-Bulb Lantern', inText: 'the kelp-bulb lantern', icon: '🏮', fromCoupleTides: 0,
    blurb: 'A kelp float with a glow in it. Makes dark corners interesting.',
    steers: 'Lights up places worth finding.', steer: { kind: 'place' },
    tripLine: '{packer} held up {item}, and the dark corner turned out to be mostly anemones.',
    homeLine: 'The lantern went back on its hook, still warm.',
  },
  {
    id: 'reed-whistle', name: 'Reed Whistle', inText: 'the reed whistle', icon: '🎵', fromCoupleTides: 0,
    blurb: 'One note. A good one.',
    steers: 'Sounds tend to answer it.', steer: { kind: 'sound' },
    tripLine: '{packer} blew {item} once and waited to see what answered.',
    homeLine: '{Item} got one last toot at the Float, to say so.',
  },
  {
    id: 'shared-snack', name: 'Snack for Sharing', inText: 'the wrapped snack', icon: '🎁', fromCoupleTides: 0,
    blurb: 'Wrapped in kelp. Enough for one more.',
    steers: 'Somebody always turns up for this.', steer: { neighbour: true },
    tripLine: '{packer} carried {item} the whole way without opening it, which took character.',
    homeLine: 'The snack did not come home. That was always the plan.',
  },
  {
    id: 'moss-pad', name: 'Moss Sitting-Pad', inText: 'the moss sitting-pad', icon: '🌿', fromCoupleTides: 5,
    blurb: 'For staying put until something small walks past.',
    steers: 'Sit long enough and creatures appear.', steer: { kind: 'creature' },
    tripLine: '{packer} set down {item}, sat, and became part of the scenery. The scenery approved.',
    homeLine: '{Item} came home with a snail on it. The snail was shown the way back.',
  },
  {
    id: 'weather-feather', name: 'Weather Feather', inText: 'the weather feather', icon: '🪶', fromCoupleTides: 5,
    blurb: 'Hold it up. It points at whatever the sky is planning.',
    steers: 'Leans toward interesting weather.', steer: { kind: 'weather' },
    tripLine: '{packer} held up {item}. It pointed left, then right, then at {packer}. Changeable, then.',
    homeLine: '{Item} went back in its crack in the driftwood, still pointing at things.',
  },
  {
    id: 'net-pouch', name: 'Net Pouch', inText: 'the net pouch', icon: '👝', fromCoupleTides: 10,
    blurb: 'Room for one more small thing. There is always one more small thing.',
    steers: 'Brings home an extra find.', steer: { sideFind: 1 },
    tripLine: '{packer} opened {item} to check it was empty. It was, and {packer} took that as a challenge.',
    homeLine: '{Item} was turned out on the Float, piece by piece, with commentary.',
  },
  {
    id: 'nap-kelp', name: 'Strand of Nap Kelp', inText: 'the strand of nap kelp', icon: '😴', fromCoupleTides: 10,
    blurb: 'Pre-softened. One end is for you.',
    steers: 'Makes for a slower, quieter trip.', steer: { mood: 'still' },
    tripLine: '{packer} wound {item} round one paw, only to test it, and the test went on for some time.',
    homeLine: '{Item} was hung up to dry. It looked well rested.',
  },
  {
    id: 'good-stick', name: 'A Very Good Stick', inText: 'the very good stick', icon: '🪵', fromCoupleTides: 15,
    blurb: 'You know one when you see one.',
    steers: 'Makes for a sillier trip.', steer: { mood: 'play' },
    tripLine: '{packer} brought {item} and found eleven uses for it, four of them sensible.',
    homeLine: '{Item} was put somewhere safe, where it can be admired.',
  },
  {
    id: 'glass-lens', name: 'Bottle-Glass Lens', inText: 'the bottle-glass lens', icon: '🔍', fromCoupleTides: 20,
    blurb: 'Everything looks greener and slightly more important.',
    steers: 'Good for noticing true things.', steer: { facts: true },
    tripLine: '{packer} looked at a barnacle through {item}. The barnacle, enlarged, had a lot going on.',
    homeLine: '{Item} was polished and set in the window. The view went green and slightly more important.',
  },
  {
    id: 'folded-note', name: 'Note Folded Small', inText: 'the folded note', icon: '💌', fromCoupleTides: 25,
    blurb: 'Not for reading on the way.',
    steers: 'Each of you finishes a line about the other.', steer: { blanks: 'about' },
    tripLine: '{packer} checked twice that {item} was still dry.',
    homeLine: '{Item} stayed folded. Some things are for later.',
  },
  {
    id: 'lucky-limpet', name: 'Lucky Limpet Shell', inText: 'the lucky limpet shell', icon: '🐚', fromCoupleTides: 30,
    blurb: 'Empty, and very lucky about it.',
    steers: 'Rare things seem to come closer.', steer: { rarity: true },
    tripLine: '{packer} rubbed {item} twice for luck, and once more because it felt nice.',
    homeLine: '{Item} went back on the ledge and took full credit for everything.',
  },
];

const BY_ID = /* @__PURE__ */ new Map(/* @__PURE__ */ SATCHEL_ITEMS.map((s) => [s.id, s]));

export function satchelItem(id: SatchelItemId | undefined): SatchelItem | undefined {
  return id === undefined ? undefined : BY_ID.get(id);
}

/** The items a couple with this many tides together may pack. */
export function availableSatchelItems(coupleTides: number): SatchelItem[] {
  const tides = Number.isFinite(coupleTides) ? Math.max(0, coupleTides) : 0;
  return SATCHEL_ITEMS.filter((s) => s.fromCoupleTides <= tides);
}

/** A story crew member from an otter profile. */
export function crewMember(
  otter: { memberId: MemberId; name: string; pronouns: PronounSet },
  aboard: CrewMember['aboard'],
  packed?: SatchelItemId,
): CrewMember {
  const member: CrewMember = { memberId: otter.memberId, aboard, name: otter.name, pronouns: otter.pronouns };
  if (packed !== undefined) member.packed = packed;
  return member;
}
