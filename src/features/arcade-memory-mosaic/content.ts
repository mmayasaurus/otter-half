// Every line of copy that comes in pools, and the how-to. Original, gender-neutral, no assumptions about the couple.
import { rng } from '@/core/gamekit';
import type { ComfortLevel, HowToStep } from '@/kits/arcade-kit';
import type { PieceCount, WrapId } from './types';

export const HEADLINES: readonly string[] = [
  'Every piece home.',
  "That's the whole picture.",
  'Look what you two made. Again.',
  'Last piece in. Paws up.',
  'Nothing left on the table but the good part.',
  'Put together, piece by piece. Sounds familiar.',
  "The table's clear and the wall's fuller.",
  'It was in there all along.',
  'No gaps. Not even a small one.',
  'Four paws, one picture.',
  'That last click was for both of you.',
  'Done, and nobody lost a piece under the sofa.',
  'You found where everything goes.',
  'One more for the wall.',
];

export const SOLO_HEADLINES: ReadonlyArray<(partner: string) => string> = [
  (name) => `All done. ${name} gets to see it whole.`,
  (name) => `Every piece home. Go on, show ${name}.`,
  () => 'A quiet one, start to finish.',
  (name) => `Finished. ${name} can hang it straight.`,
  () => 'Patient paws. Lovely work.',
];

/** Shown for a mosaic finished before a partner has joined the Raft. */
const ALONE_HEADLINES: readonly string[] = [
  'Every piece home.', "That's the whole picture.", 'A quiet one, start to finish.', 'Patient paws. Lovely work.',
];

/** Picked with the puzzle id, so both phones say the same thing. */
export function headlineFor(puzzleId: string, together: boolean, partnerName: string | undefined): string {
  const r = rng(puzzleId).fork('headline');
  if (together) return r.pick(HEADLINES);
  return partnerName ? r.pick(SOLO_HEADLINES)(partnerName) : r.pick(ALONE_HEADLINES);
}

export const NOTE_PLACEHOLDERS: readonly string[] = [
  'What were you thinking when this was taken?',
  'Tell them why you picked this one.',
  'The part of this day they might not know.',
  "One thing you'd do again exactly the same.",
  "What you'd say if you were sitting next to them right now.",
  'Where should the two of you go next?',
  'The smallest detail in this picture that you love.',
  'What happened five minutes after this.',
  'Something this one always makes you hum.',
];

export const TITLE_PLACEHOLDERS: readonly string[] = [
  'That windy afternoon', 'The good bench', 'Breakfast, eventually', 'Before the rain', 'Somewhere with stairs',
  'The long way round', 'Two coats, one umbrella',
];

export const COUNT_LINES: Readonly<Record<PieceCount, string>> = {
  12: 'a coffee break',
  24: 'an easy evening',
  48: 'a few sittings',
  96: 'a week on the table',
};

export const COMFORT_LINES: Readonly<Record<ComfortLevel, string[]>> = {
  calm: ['Pieces snap from further away', 'A faint picture shows in the frame', 'Any piece can click straight into its place'],
  rolling: ['Standard snap', 'The lid is there when you want a look', 'Edge pieces click into the frame; the rest join their neighbours'],
  choppy: ['Pieces need to be close to snap', 'No guide, no lid, no glow'],
};

export const HOW_TO: HowToStep[] = [
  { title: 'Pick one up', body: "Drag a piece. It rides above your finger so you can see where it's going." },
  { title: 'Click', body: 'Let go near a neighbour and it clicks. Joined pieces move as one.' },
  { title: 'Find the edges', body: 'Edge pieces click into the frame. Pinch to zoom, drag the sand to look around.' },
  { title: 'Leave it out', body: "It's one table for both of you. Leave it half done; it will be here." },
];

export const WRAPS: ReadonlyArray<{ id: WrapId; title: string }> = [
  { id: 'kelp-stripe', title: 'Kelp stripe' },
  { id: 'shell-dot', title: 'Shell dot' },
  { id: 'wave-line', title: 'Wave line' },
];

export const pieces = (n: number): string => (n === 1 ? '1 piece' : `${n} pieces`);

export const TITLE_MAX = 40;
export const CAPTION_MAX = 140;
export const NOTE_MAX = 280;
export const MAX_ACTIVE = 6;
