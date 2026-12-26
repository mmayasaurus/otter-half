// Chapter 9 brings no Loose Ends of its own and no Snarl. What it has is the last pull.
import type { EncounterDef, PullDef } from '@/kits/rpg-engine';
import { enc } from '../_kit';

export const encounters: EncounterDef[] = [
  enc('ch9-enc-root-threads', 22, ['le-stray-thread', 'le-stray-thread', 'le-kink']),
  enc('ch9-enc-old-habits', 22, ['le-old-habit', 'le-encore']),
  enc('ch9-enc-slack-water', 22, ['le-cold-snap', 'le-hearsay']),
  enc('ch9-enc-long-watch', 23, ['le-overthinker', 'le-broken-record', 'le-snooze']),
  enc('ch9-enc-last-errand', 24, ['le-stray-thread', 'le-odd-sock']),
  enc('ch9-enc-the-slack', 23, ['le-granny-knot', 'le-plot-twist'], 'knotty'),
];

/** No questions, like the very first pull of the story. It belongs to no Snarl: `index.pull('ch9-first-knot')`. */
export const pull: PullDef = {
  id: 'ch9-first-knot', title: 'The First Knot', beats: 3, ends: ['The standing end', 'The working end'], besides: ['hale-oarlock', 'hartley-splice'],
  prompt: 'Take hold, and pull when you are ready.',
  intro: 'It is the oldest knot in the sea, and it is only a knot. Hale is on one end. Hartley is on the other. There is room.',
  steps: [
    { heave: 'The rope comes up out of the dark, worn smooth in one place.' },
    { heave: 'A hand\'s width of slack. Then none.' },
    { heave: 'It holds.' },
  ],
  done: 'Hale lets go. Nothing falls.',
  fray: 'Fray takes the place in the line it once left, for exactly as long as it is needed.',
};
