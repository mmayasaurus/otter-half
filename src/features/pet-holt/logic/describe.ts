// What the den looks like in words, for screen readers (spec 9). Pure.
import type { DenState, RoomKey, Zone } from '../types';
import { andList } from '../content/strings';
import { ROOMS, slotById, fixtureOfSlot } from './rooms';
import { columnOf, piecesIn, type PlacedPiece } from './pieces';

const WHERE: readonly [Zone, string][] = [
  ['wall', 'on the wall'], ['hang', 'hanging'], ['floor', 'on the floor'], ['rug', 'underfoot'],
  ['shelf', 'on the shelf'], ['rack', 'on the blanket rail'], ['water', 'on the water'],
];

export function describeRoom(state: DenState, room: RoomKey, title: string, otters: readonly string[] = []): string {
  const pieces = piecesIn(state, room);
  const groups = WHERE.flatMap(([zone, where]) => {
    const names = pieces.filter((p) => p.def.zone === zone).map((p) => p.def.name);
    return names.length ? [`${where}, ${andList(names)}`] : [];
  });
  const count = pieces.length === 0 ? 'Nothing on show yet.' : `${pieces.length} ${pieces.length === 1 ? 'piece' : 'pieces'}: ${groups.join('; ')}.`;
  return [`${title}.`, count, ...otters].join(' ');
}

/** 'on the wall, column 2 of 6, row 3' */
export function placeOf(piece: PlacedPiece): string {
  const spec = ROOMS[piece.where];
  const { zone } = piece.def;
  if (piece.spot.slot) {
    const spot = slotById(spec, piece.spot.slot);
    const fixture = spec.fixtures.find((f) => f.id === fixtureOfSlot(piece.spot.slot!));
    return `${zone === 'rack' ? 'on the blanket rail' : 'on the shelf'}, spot ${1 + (fixture?.slots.indexOf(spot!) ?? 0)} of ${fixture?.slots.length ?? 1}`;
  }
  const lane = zone === 'water' ? spec.water! : spec.lane;
  const where = WHERE.find(([z]) => z === zone)![1];
  const column = `column ${columnOf(piece) - lane[0] + 1} of ${lane[1] - lane[0] + 1}`;
  const more = zone === 'wall' ? `, row ${(piece.spot.y ?? 0) + 1}` : (zone === 'floor' || zone === 'hang') && piece.spot.depth === 1 ? ', in front' : '';
  return `${where}, ${column}${more}`;
}

const POSE_WORDS: Record<string, string> = { sit: 'is sitting comfortably', write: 'is sitting and writing', weave: 'is sitting and weaving', 'nap-blanket': 'is napping under a blanket' };
export function otterWords(name: string, pose: string): string {
  return `${name} ${POSE_WORDS[pose] ?? 'is here'}.`;
}
