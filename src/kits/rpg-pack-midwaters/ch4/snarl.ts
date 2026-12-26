import type { MoveDef, PullDef, SnarlDef } from '@/kits/rpg-engine';
import { always, atFocus, knots, puzzle } from '../shared/build';

/** Powers are what the gates settled on; tune them only together with `SnarlDef.scale` (spec 4.5). */
export const moves: MoveDef[] = [
  { id: 'ch4-mv-see-also', name: 'See Also', speed: 'steady', target: 'heroes', cost: 1, effects: [{ op: 'hit', power: 75 }],
    card: 'Sends each of you to the other one\'s shelf.' },
  { id: 'ch4-mv-wrong-drawer', name: 'Wrong Drawer', speed: 'steady', target: 'hero', cost: 0, effects: [{ op: 'hit', power: 90 }],
    card: 'Files you under Umbrellas. You are not an umbrella.' },
  { id: 'ch4-mv-refile', name: 'Refile', speed: 'slow', target: 'heroes', cost: 0,
    effects: [{ op: 'hit', power: 180 }, { op: 'focus', amount: -1 }], card: 'Puts everything back where it never was.' },
];

const KEEP_USE: [string, string][] = [['keep', 'Keep'], ['use', 'Use']];
const DIP = 'The scale dips. Somebody coughs. Have another look at that one.';

export const pull: PullDef = {
  id: 'ch4-pull', title: 'Keep and Use', beats: 3, ends: ['The Pickings\' heap', 'The Tidy\'s heap'], besides: ['ch4-clove', 'ch4-thrift'],
  helpers: ['ch4-clove', 'ch4-thrift'],
  prompt: 'Two heaps, one scale. Sort your heap until it hangs level.',
  intro: 'Clove cannot put anything in Use. Thrift cannot put anything in Keep. So they have swapped heaps, and each has been given a Tender.',
  steps: [
    { heave: 'The scale creaks. It has not been asked to do this in years.', puzzles: [
      puzzle(1, 'That rope has three more goes in it. Tell them. Three.', 'A rope with some fraying at one end.', KEEP_USE, 'use', DIP),
      puzzle(0, 'There is one set. If it gets wet there is no set.', 'Forty years of tide tables, alphabetized by tide.', KEEP_USE, 'keep', DIP)] },
    { heave: 'Three things each way, and it is nearly level.', puzzles: [
      puzzle(1, 'Best lunch wrapper I ever had. Only map of the place, mind.', 'A map of the Wet Stacks. It has been a lunch wrapper.', KEEP_USE, 'keep', DIP),
      puzzle(0, 'I wrote that label. It has held up the east wing since spring.', 'A ladder. The label says: Ladder, decorative.', KEEP_USE, 'use', DIP)] },
    { heave: 'It levels. Nobody claps. Somebody nearly does.', puzzles: [
      puzzle(1, 'Thirty years I have had that. Do not let anybody write on it.', 'A catalog card, soft at the corners. It reads: Friend, one.', KEEP_USE, 'keep', DIP),
      puzzle(0, 'The label is mine. The label is, on reflection, wrong.', 'A chipped mug in a labeled box. The label reads: Do not use.', KEEP_USE, 'use', DIP)] },
  ],
  done: 'Clove pours tea into the mug with the air of someone defusing it. Thrift hands over the card, to be filed. Under where it was.',
  fray: 'Fray sorts the other heap by sitting on things until one feels right.',
};

const DRAWER = [atFocus(1, 'ch4-mv-see-also', 'threatening'), always('mv-fuss', 'threatening')];

/** Trade jobs: the piles change owners when the phase turns, so over the fight each hero does both. */
export const snarl: SnarlDef = {
  id: 'ch4-misfile', name: 'The Misfile', chapterId: 'ch4', art: 'snarl-misfile', center: 'center-two-gifts', pull,
  staggerLineId: 'ch4-say-misfile-stagger', settleLineId: 'ch4-say-misfile-settle', twist: { k: 'keep-use' },
  scale: { tanglePct: 80, hitPct: 100 },
  phases: [
    { belowPct: 100, ai: DRAWER, sayLineId: 'ch4-say-misfile-1',
      knots: { firstAt: 2, every: 4, rounds: 3, effectId: 'ch4-mv-refile', knots: knots('a:keep', 'b:use') } },
    { belowPct: 66, ai: DRAWER, sayLineId: 'ch4-say-misfile-2',
      knots: { every: 4, rounds: 3, effectId: 'ch4-mv-refile', knots: knots('a:use', 'a:use', 'b:keep', 'b:keep') } },
    { belowPct: 33, ai: [always('ch4-mv-wrong-drawer', 'threatening')], sayLineId: 'ch4-say-misfile-3',
      knots: { every: 3, rounds: 2, effectId: 'ch4-mv-refile', knots: knots('a:keep', 'b:use', 'either:misc') } },
  ],
};

export const snarlLook = 'A catalog drawer the size of a room, filing and refiling itself.';
export const snarlLines: Record<string, string> = {
  'ch4-say-misfile-1': 'File under: {b}. No. File under: {a}, see {b}.',
  'ch4-say-misfile-2': 'The name cards flip. Whoever was keeping is using now. The drawer looks pleased with this system.',
  'ch4-say-misfile-3': 'It has run out of drawers and is filing by feel. Umbrellas, mostly.',
  'ch4-say-misfile-stagger': 'It opens every drawer at once and stands there, trying to remember what it came in for.',
  'ch4-say-misfile-settle': 'The last drawer slides shut. At the back: two small parcels, and both names spelled right.',
};
export const snarlHints = [
  'Each of you has a pile. When the lines change, so do the piles.',
  'Refile is written on the round counter. Untie every Knot before it lands and the drawer loses a round.',
  'Any mark unties a Knot. Save 1 Focus each for the round the Knots appear.',
];
