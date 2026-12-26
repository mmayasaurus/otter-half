import type { MoveDef, PullDef, SnarlDef } from '@/kits/rpg-engine';
import { always, atFocus, FRESHER, knots, puzzle } from '../shared/build';

/** Powers are what the gates settled on; tune them only together with `SnarlDef.scale` (spec 4.5). */
export const moves: MoveDef[] = [
  { id: 'ch5-mv-draft', name: 'Draft', speed: 'swift', target: 'hero', cost: 0, effects: [{ op: 'hit', power: 90 }],
    card: 'Finds the gap between the towel and the shoulder.' },
  { id: 'ch5-mv-ice-over', name: 'Ice Over', speed: 'swift', target: 'self', cost: 2, effects: [{ op: 'cover', power: 90, turns: 2 }],
    card: 'Turns a bit more of its back.' },
  { id: 'ch5-mv-cold-front', name: 'Cold Front', speed: 'slow', target: 'heroes', cost: 0,
    effects: [{ op: 'hit', power: 180 }, { op: 'focus', amount: -1 }], card: 'Both bathhouses go quiet at once.' },
];

const VALVE = 'Your paw is on the valve. How much?';
const HOW_MUCH: [string, string][] = [['little', 'A little'], ['lot', 'A lot'], ['leave', 'Leave it']];
const CRACK = 'A hairline crack, there and gone. Ask again across the way.';
const valves = (fromJuniper: string, fromSaffron: string, right: string) => [
  puzzle(1, fromJuniper, VALVE, HOW_MUCH, right, CRACK), puzzle(0, fromSaffron, VALVE, HOW_MUCH, right, CRACK),
];

export const pull: PullDef = {
  id: 'ch5-pull', title: 'Same Rate', beats: 4, ends: ['The Simmer valve', 'The Steep valve'], besides: ['ch5-saffron', 'ch5-juniper'],
  helpers: ['ch5-saffron', 'ch5-juniper'],
  prompt: 'Two valves, one pool. Open them at the same rate, or the ice cracks.',
  intro: 'The owners will not speak to each other. Each will tell the Tender beside them, quite freely, what the other one ought to be doing.',
  steps: [
    { heave: 'Both pipes knock, once, together.', puzzles: valves(
      'Tell the establishment opposite: a little. They never rushed the first part.', 'Gently, tell them. It was always gently to start.', 'little') },
    { heave: 'The ice goes from white to clear.', puzzles: valves(
      'The same again. No more than that. They know.', 'Same as before. Do not let them get clever.', 'little') },
    { heave: 'Ten seconds. The two owners count under their breath and finish at the same time.', puzzles: valves(
      'Now hands off. They used to count to ten.', 'Tell them to stop there and let it think. Ten seconds.', 'leave') },
    { heave: 'Both valves open, at one rate, and the ice is only water.', puzzles: valves(
      'Now all the way. They will want to. Let them.', 'Now. The whole thing. Go on, tell them.', 'lot') },
  ],
  done: 'They gave you the same instructions. Neither of them knows that yet.',
  fray: 'Fray turns the other valve by hanging off it. The rate is, somehow, correct.',
};

const BACK_TURNED = [atFocus(2, 'ch5-mv-ice-over', 'self'), always('ch5-mv-draft', FRESHER)];

/** Keep pace: east is seat a's side, west is seat b's, and at the end both have to thaw in the same round. */
export const snarl: SnarlDef = {
  id: 'ch5-cold-shoulder', name: 'The Cold Shoulder', chapterId: 'ch5', art: 'snarl-cold-shoulder', center: 'center-shared-blanket', pull,
  staggerLineId: 'ch5-say-shoulder-stagger', settleLineId: 'ch5-say-shoulder-settle', twist: { k: 'even', crackMoveId: 'ch5-mv-draft' },
  scale: { tanglePct: 70, hitPct: 100 },
  phases: [
    { belowPct: 100, ai: BACK_TURNED, sayLineId: 'ch5-say-shoulder-1',
      knots: { firstAt: 2, every: 3, rounds: 2, effectId: 'ch5-mv-cold-front', knots: knots('a:east', 'b:west') } },
    { belowPct: 66, ai: BACK_TURNED, sayLineId: 'ch5-say-shoulder-2',
      knots: { every: 4, rounds: 3, effectId: 'ch5-mv-cold-front', knots: knots('a:east', 'a:east', 'b:west', 'b:west') } },
    { belowPct: 33, ai: [always('mv-flap', FRESHER)], sayLineId: 'ch5-say-shoulder-3',
      knots: { every: 3, rounds: 2, effectId: 'ch5-mv-cold-front', sameRound: true, knots: knots('a:east', 'b:west') } },
  ],
};

export const snarlLook = 'Two shoulders of ice, back to back, one facing each bathhouse.';
export const snarlLines: Record<string, string> = {
  'ch5-say-shoulder-1': 'It turns its back on both houses at once. That takes some doing.',
  'ch5-say-shoulder-2': 'More icicles, in two tidy rows. East is {a}. West is {b}. It would like that kept clear.',
  'ch5-say-shoulder-3': 'Both sides are dripping. Neither will admit to going first.',
  'ch5-say-shoulder-stagger': 'East and west give way in the same moment. It turns round to see who started it.',
  'ch5-say-shoulder-settle': 'The ice sits down as water. In the middle of it, folded very small, is a knitted blanket.',
};
export const snarlHints = [
  'East is one of you, west is the other. Neither can thaw the other one\'s side.',
  'At the end, both sides want to thaw in the same round. Pin the Untying Signal.',
  'If a Knot is still tied when Cold Front lands, Guard. It halves the chill and gives you 1 Focus.',
];
