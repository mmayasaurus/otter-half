// The comfort levers of every splash (spec 4.2). They only ever change one player's own generosity.
import type { ComfortLevel } from '@/kits/arcade-kit';
import type { Ease, SplashRules } from './types';

export const EASE: Readonly<Record<ComfortLevel, Ease>> = {
  calm: { level: 'calm', extraMs: 5000, freeSlips: 2, slipMs: 150, perfectMs: 90, goodMs: 180, showPct: 140, reach: 140, hints: true },
  rolling: { level: 'rolling', extraMs: 2000, freeSlips: 1, slipMs: 250, perfectMs: 70, goodMs: 140, showPct: 100, reach: 110, hints: false },
  choppy: { level: 'choppy', extraMs: 0, freeSlips: 0, slipMs: 400, perfectMs: 50, goodMs: 110, showPct: 75, reach: 90, hints: false },
};

const LEVERS: Readonly<Record<ComfortLevel, readonly string[]>> = {
  calm: ['5 extra seconds', 'Two slips forgiven', 'Wider beat window', 'Longer looks', 'Next target glows'],
  rolling: ['2 extra seconds', 'One slip forgiven', 'Standard windows'],
  choppy: ['No extras', 'Every slip counts', 'Tight windows'],
};

export const describeComfort = (level: ComfortLevel): string[] => [...LEVERS[level]];

/** This player's play window for a splash. */
export const windowFor = (rules: Pick<SplashRules, 'windowMs' | 'usesExtra'>, ease: Ease): number =>
  rules.windowMs + (rules.usesExtra ? ease.extraMs : 0);

/** A slip beyond the forgiven ones costs something. `count` is the number of slips including this one. */
export const isPaid = (count: number, ease: Ease): boolean => count > ease.freeSlips;
