// Captions, bubble lines and plan names (spec 6.4, 6.5, 6.7). Original, short, never about anyone's absence.
import type { TimeOfDay } from '../logic/otters';

export const CAPTIONS: Readonly<Record<TimeOfDay, readonly string[]>> = {
  dawn: [
    'Morning light through the roots. Somebody left the kettle stone warm.',
    'Dawn. The tide has only just remembered it has a job.',
    'First light on the planks. The whole den smells of clean salt.',
    'Early. A gull says something rude and everyone lets it go.',
    'Pale gold in the windows. The rug is winning against getting up.',
    'The day is still folded. No need to shake it out yet.',
  ],
  day: [
    'Mid-afternoon. The den smells of kelp and good ideas.',
    'Sand on the floor again. Nobody is sorry.',
    'Sunlight has found the good shelf and is staying for lunch.',
    'Somebody has been rolling pebbles. The pebbles seem pleased.',
    'High water, easy breeze, one door that never quite shuts.',
    'The roots creak like an old boat with a good story.',
  ],
  dusk: [
    'Dusk. One lantern is doing the work of three.',
    'The water outside has gone the colour of plum jam.',
    'Evening. Everything in here looks softer than it did at noon.',
    'The gulls have gone in. The crabs have the beach.',
    'Long shadows on the planks. Good hour for a warm drink.',
    'The last light comes in low and has a look at the rug.',
  ],
  night: [
    'Night. The Mouth is breathing in and out with the tide.',
    'Quiet in here. The good kind.',
    'Stars on the water, two or three of them possibly real.',
    'The windows glow. From the bay the den looks like a kept secret.',
    'Deep night. Even the driftwood has stopped drifting.',
    'Moonlight on the planks, thin as a blanket and nearly as kind.',
  ],
};

export type BubbleMood = 'sit' | 'write' | 'weave' | 'together' | 'watch';
/** A napping otter only ever says three small bubbles. */
export const BUBBLES: Readonly<Record<BubbleMood, readonly string[]>> = {
  sit: [
    'Just sitting. It’s going well.',
    'This floor and I understand each other.',
    'I moved nothing. I supervised.',
    'Listen. The roof is humming.',
    'I found the warm spot. Not telling.',
    'Good den. Eleven out of ten pebbles.',
  ],
  write: [
    'Dear diary: found a very round pebble.',
    'How do you spell “splosh”?',
    'Chapter one: lunch. Chapter two: also lunch.',
    'I’m writing down the nice bits.',
  ],
  weave: [
    'Over, under, over, snack.',
    'It’s a scarf. Or a very long mitten.',
    'One more row. I said that nine rows ago.',
  ],
  together: [
    'We live here. Look at us, living here.',
    'Shh. We’re being cosy at each other.',
    'Your half of the floor is lovely too.',
  ],
  watch: [
    'A little to the left. No. Yes. Perfect.',
    'Ooh. Is that going there? Bold.',
    'I’ll hold the idea of the other end.',
    'Mind the tail. Mine, specifically.',
  ],
};

export const PLAN_NAMES: readonly string[] = [
  'Sunday slow', 'Storm shelter', 'Company’s coming', 'Bare paws', 'Lantern night', 'Spring shake-out',
  'Nest mode', 'Low tide, low effort', 'Everything on show', 'Room to dance', 'Rain on the roots', 'Harbour lights',
];
