import type { MoveDef, PullDef, SnarlDef } from '@/kits/rpg-engine';
import { always, atFocus, FRESHER, knots, puzzle } from '../shared/build';

/** Powers are what the gates settled on; tune them only together with `SnarlDef.scale` (spec 4.5). */
export const moves: MoveDef[] = [
  { id: 'ch6-mv-settle-back', name: 'Settle Back', speed: 'swift', target: 'self', cost: 2, effects: [{ op: 'cover', power: 80, turns: 2 }],
    card: 'Gets comfortable. It is good at that.' },
  { id: 'ch6-mv-another-lap', name: 'Another Lap', speed: 'slow', target: 'heroes', cost: 0,
    effects: [{ op: 'hit', power: 180 }, { op: 'focus', amount: -1 }], card: 'Round again. You were here a minute ago.' },
];

const WHICH = 'The Rut has seen two of these before. Which one has it not?';
const STEPS: [string, string][] = [['heave', 'Heave'], ['ease', 'Ease'], ['sidestep', 'Sidestep']];
const SEEN = 'You did that one yesterday. So did the Rut.';

export const pull: PullDef = {
  id: 'ch6-pull', title: 'Out of Step', beats: 3, ends: ['The inside of the bend', 'The outside of the bend'], besides: ['ch6-gale', 'ch6-barley'],
  helpers: ['ch6-gale', 'ch6-barley'],
  prompt: 'The Rut braces for whatever it expects. Do the other thing.',
  intro: 'From where you stand you can see what it expects of the other end, and not of yours. So tell each other.',
  steps: [
    { heave: 'One hauls, one gives. The circle goes egg-shaped.', puzzles: [
      puzzle(1, 'It is braced on their side for a heave, and for a dodge.', WHICH, STEPS, 'ease', SEEN),
      puzzle(0, 'It has dug in over there. It wants them to slacken, or to step out.', WHICH, STEPS, 'heave', SEEN)] },
    { heave: 'A heave and a dodge. The current trips over itself.', puzzles: [
      puzzle(1, 'It has gone soft on their side, and it is watching their feet.', WHICH, STEPS, 'heave', SEEN),
      puzzle(0, 'It is holding tight over there, and ready for slack.', WHICH, STEPS, 'sidestep', SEEN)] },
    { heave: 'A step aside, and slack. The loop loses its place.', puzzles: [
      puzzle(1, 'It is ready for them to pull, or to let go.', WHICH, STEPS, 'sidestep', SEEN),
      puzzle(0, 'It is leaning the way they hauled, and watching for a step.', WHICH, STEPS, 'ease', SEEN)] },
  ],
  done: 'The circle opens. It still goes round. It just ends up somewhere slightly else each time.',
  fray: 'Fray takes the other end and does three things. Nobody, including Fray, could tell you which.',
};

/** Surprise each other: the Encore beside it learns whichever move last worked, so two heroes with two ideas go through it fastest. */
export const snarl: SnarlDef = {
  id: 'ch6-rut', name: 'The Rut', chapterId: 'ch6', art: 'snarl-rut', center: 'center-two-mugs', pull,
  scale: { tanglePct: 80, hitPct: 100 },
  staggerLineId: 'ch6-say-rut-stagger', settleLineId: 'ch6-say-rut-settle', twist: { k: 'seen-it', memory: 3 },
  phases: [
    { belowPct: 100, ai: [always('mv-fuss', 'mostFocus')], sayLineId: 'ch6-say-rut-1',
      knots: { firstAt: 3, every: 4, rounds: 3, effectId: 'ch6-mv-another-lap', knots: knots('either', 'either') } },
    { belowPct: 66, ai: [atFocus(2, 'ch6-mv-settle-back', 'self'), always('mv-fuss', 'mostFocus')], sayLineId: 'ch6-say-rut-2',
      knots: { every: 4, rounds: 3, effectId: 'ch6-mv-another-lap', knots: knots('a', 'b', 'either') } },
    { belowPct: 33, ai: [always('mv-flap', FRESHER)], sayLineId: 'ch6-say-rut-3',
      knots: { every: 3, rounds: 2, effectId: 'ch6-mv-another-lap', knots: knots('a', 'b') } },
  ],
};

export const snarlLook = 'A perfectly round current with two mugs turning slowly in the middle.';
export const snarlLines: Record<string, string> = {
  'ch6-say-rut-1': 'Round it goes. It does the same thing every time, and is in no way embarrassed about it.',
  'ch6-say-rut-2': 'A small wobble. It settles back, and pretends that was part of the circle.',
  'ch6-say-rut-3': 'It is nearly a spiral now. It has not noticed. Nobody tell it.',
  'ch6-say-rut-stagger': 'Something new happened. It stops, quite still, to go over what it was.',
  'ch6-say-rut-settle': 'It loosens, and drifts, and lets go of two mugs. They are yours. They are still warm.',
};
export const snarlHints = [
  'Another Lap is on the round counter. Untie every Knot before it lands and the Rut loses a round.',
  'The Encore beside it learns the last move that worked. Take turns, with different ones.',
  'It does the same thing every round to begin with. Guard early if you like: you know what is coming.',
];
