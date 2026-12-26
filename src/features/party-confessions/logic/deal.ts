// Dealt cards into the steps of a session (spec 4.1). Pure.
import type { Card, Dealt } from '@/kits/party-deck-kit';
import { arrange } from './arrange';
import type { AnyStep, WhichPrompt } from './types';

type Prompt = WhichPrompt;

/** Which pack a card came from: the packs share one id range, so the caller knows. */
export type PackOf = (cardId: string) => string | undefined;

export function toStep(d: { id: string; source: AnyStep['source']; card: Card<Prompt>; authorId?: string }, packOf: PackOf): AnyStep {
  const bottle = d.source === 'custom';
  const { text, title, followUps, topics, depth } = d.card;
  const pack = bottle ? undefined : packOf(d.id);
  return {
    cardId: d.id, source: d.source, text, depth: bottle ? 2 : (Math.min(3, depth) as 1 | 2 | 3),
    ...(bottle && d.authorId ? { authorId: d.authorId } : {}),
    ...(pack ? { pack } : {}),
    ...(topics?.length ? { topics } : {}),
    ...(title ? { title } : {}),
    ...(followUps?.[0] ? { nudge: followUps[0] } : {}),
  };
}

export function buildSteps(dealt: readonly Dealt<Prompt>[], packOf: PackOf): AnyStep[] {
  const steps = dealt.flatMap((d) => (d.source === 'resting' || d.source === 'wildcard' ? [] : [toStep(d, packOf)]));
  return arrange(steps.map((step) => ({ step, depth: step.depth, bottle: step.source === 'custom' }))).map((x) => x.step);
}

const RANGES: [from: number, to: number, pack: string][] = [
  [1, 1, 'mischief'], [2, 100, 'everyday'], [101, 179, 'mischief'], [180, 183, 'whatif'], [184, 184, 'everyday'], [185, 250, 'whatif'],
];
const NEVER_RANGES: [from: number, to: number, pack: string][] = [[1, 110, 'small'], [111, 190, 'out'], [191, 250, 'wayback']];

/** Card ids are permanent and every pack owns its numbers, so an id is enough to name the pack. */
export function packOf(cardId: string): string | undefined {
  const m = /^(wch|nvr)-(\d{4})$/.exec(cardId);
  if (!m) return undefined;
  const n = Number(m[2]);
  return (m[1] === 'wch' ? RANGES : NEVER_RANGES).find(([a, b]) => n >= a && n <= b)?.[2];
}
