// The six quick taps: the complete, fixed set (spec 6.1).
import type { QuickTapId } from '../model';

export interface QuickTap {
  id: QuickTapId;
  /** sticker label, also the preview text */
  label: string;
  /** chip text: emoji + short name */
  chip: string;
  emoji: string;
  /** accessible name of the chip */
  a11y: string;
  /** what the one-shot animation shows (also the sticker's long description) */
  anim: string;
}

export const QUICK_TAPS: readonly QuickTap[] = [
  {
    id: 'wave', label: 'a wave', chip: 'Wave', emoji: '👋', a11y: 'Send a wave',
    anim: 'An otter floating on its back, waving one paw, flicking two little arcs of water.',
  },
  {
    id: 'hug', label: 'a hug', chip: 'Hug', emoji: '🫂', a11y: 'Send a hug',
    anim: 'Two otters drifting together into a squashy hug while three small hearts rise.',
  },
  {
    id: 'kiss', label: 'a kiss', chip: 'Kiss', emoji: '😘', a11y: 'Send a kiss',
    anim: 'An otter leaning in as a coral heart floats across and pops into four petals.',
  },
  {
    id: 'on-my-way', label: 'On my way', chip: 'On my way', emoji: '🛶', a11y: 'Send "On my way"',
    anim: 'An otter paddling a tiny driftwood raft across a bobbing line of waves.',
  },
  {
    id: 'home-safe', label: 'Home safe', chip: 'Home safe', emoji: '🏮', a11y: 'Send "Home safe"',
    anim: 'An otter tucked into a ribbon of kelp while the lantern beside it glows on.',
  },
  {
    id: 'thinking-of-you', label: 'Thinking of you', chip: 'Thinking of you', emoji: '💭', a11y: 'Send "Thinking of you"',
    anim: 'An otter looking up at a thought bubble with the other otter inside it.',
  },
];

const BY_ID = new Map<string, QuickTap>(QUICK_TAPS.map((t) => [t.id, t]));
export const quickTap = (id: string | null | undefined): QuickTap | undefined => (id ? BY_ID.get(id) : undefined);
export const tapLabel = (id: string): string | undefined => BY_ID.get(id)?.label;
