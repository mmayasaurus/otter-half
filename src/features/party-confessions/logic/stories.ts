// One nudge per "have", and the line that lands on the shared story list (spec 4.4). Pure and seeded.
import { rng } from '@/core/gamekit';
import type { MemberId } from '@/kits/party-play-kit';
import { STORY_MAX } from '../config';
import { BOTH_NUDGES, CASE_LINES, NUDGES } from '../content/lines';
import { clip, len } from './text';
import type { Have, Seats } from './types';

export function nudgeFor(step: { nudge?: string }, seed: string, index: number): string {
  return step.nudge ?? rng(`${seed}:nudge:${index}`).pick([...NUDGES]);
}

export interface Nudge {
  text: string;
  /** Only the listener pins a story; `owedBy` is who tells it, absent when both do. */
  pin?: { owedBy?: MemberId };
}

export function followUpFor(p: {
  step: { nudge?: string }; seed: string; index: number; mine: Have; theirs: Have; partner: { id: MemberId; name: string };
}): Nudge | undefined {
  if (p.mine === 'have' && p.theirs === 'have') {
    return { text: rng(`${p.seed}:both:${p.index}`).pick([...BOTH_NUDGES]), pin: {} };
  }
  if (p.theirs === 'have') return { text: `Ask them: ${nudgeFor(p.step, p.seed, p.index)}`, pin: { owedBy: p.partner.id } };
  if (p.mine === 'have') return { text: `${p.partner.name} gets to ask: ${nudgeFor(p.step, p.seed, p.index)}` };
  return undefined;
}

/** Fits a line into the list's limit by shortening the quoted part, never the ending. */
function fit(before: string, text: string, after: string): string {
  const room = Math.max(1, STORY_MAX - len(before) - len(after));
  return clip(`${before}${clip(text.replace(/"/g, "'"), room)}${after}`, STORY_MAX);
}

export const storyOf = (name: string, text: string): string => fit(`${name}: "`, text, '." The story, please.');
export const storyOfBoth = (text: string): string => fit('Both of you: "', text, '." Swap stories.');
export const debateOf = (text: string): string => fit('Still up for debate: which of you would ', text, '?');

export const caseLine = (seed: string, step: number): string => rng(`${seed}:case:${step}`).pick([...CASE_LINES]);
/** Who opens a case: the same otter on both phones. */
export const firstSpeaker = (seed: string, step: number, seats: Seats): MemberId => rng(`${seed}:first:${step}`).pick([...seats]);
