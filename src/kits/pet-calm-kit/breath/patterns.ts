// The five breath patterns and their lookups. Pure data and pure functions.
import type { BreathIntent, BreathPattern, BreathPatternId, PaceOpts } from '../types';
import { cycleMs } from './clock';

export const PATTERNS: BreathPattern[] = [
  {
    id: 'even-tide',
    name: 'Even Tide',
    blurb: 'In and out at the same slow pace, like a swell that never hurries.',
    phases: [
      { kind: 'in', seconds: 5.5 },
      { kind: 'out', seconds: 5.5 },
    ],
    basis: 'well-studied',
    basisNote: 'Slow, even breathing at about five and a half breaths a minute is the best-studied pattern here.',
    intents: ['settle', 'focus'],
  },
  {
    id: 'long-ebb',
    name: 'Long Ebb',
    blurb: 'A shorter breath in, a longer breath out. Good for letting the day drain off.',
    phases: [
      { kind: 'in', seconds: 4 },
      { kind: 'out', seconds: 6 },
    ],
    basis: 'promising',
    basisNote: 'Same slow pace as Even Tide. The longer out-breath is a common variation with less research of its own.',
    intents: ['settle', 'sleep'],
  },
  {
    id: 'four-corners',
    name: 'Four Corners',
    blurb: 'In, pause, out, pause, four counts each. A steady square to walk around.',
    phases: [
      { kind: 'in', seconds: 4 },
      { kind: 'hold', seconds: 4 },
      { kind: 'out', seconds: 4 },
      { kind: 'rest', seconds: 4 },
    ],
    basis: 'traditional',
    basisNote: 'A long-taught tradition. People like it for focus; studies of it are few.',
    intents: ['focus'],
  },
  {
    id: 'lullaby-count',
    name: 'Lullaby Count',
    blurb: "In for four, a long soft pause, out for eight. Four rounds and that's the whole thing.",
    phases: [
      { kind: 'in', seconds: 4 },
      { kind: 'hold', seconds: 7 },
      { kind: 'out', seconds: 8 },
    ],
    basis: 'traditional',
    basisNote: 'A traditional count for winding down. Evidence is thin and mixed, so we keep it short.',
    intents: ['sleep'],
    maxCycles: 4,
  },
  {
    id: 'double-sip',
    name: 'Double Sip',
    blurb: 'Two sips of air through the nose, then one long, slow breath out through the mouth.',
    phases: [
      { kind: 'in', seconds: 2 },
      { kind: 'top-up', seconds: 1 },
      { kind: 'out', seconds: 6 },
    ],
    basis: 'promising',
    basisNote: 'One good-sized trial found it lifted mood over a month. Promising, not proven.',
    intents: ['settle', 'lift'],
    words: { in: 'Sip in through your nose', out: 'Long, slow out through your mouth' },
  },
];

export const DEFAULT_PATTERN_ID: BreathPatternId = 'even-tide';

/** The three lengths offered for patterns without a cap, in seconds. */
export const BREATH_LENGTHS: number[] = [60, 180, 300];

const BY_ID = new Map<string, BreathPattern>(PATTERNS.map((p) => [p.id, p]));

export function isPatternId(id: unknown): id is BreathPatternId {
  return typeof id === 'string' && BY_ID.has(id);
}

/** Unknown ids (old stored prefs, a typo in a URL) fall back to the default pattern. */
export function getPattern(id: BreathPatternId): BreathPattern {
  return BY_ID.get(id) ?? (BY_ID.get(DEFAULT_PATTERN_ID) as BreathPattern);
}

const INTENT_ORDER: Record<BreathIntent, BreathPatternId[]> = {
  settle: ['even-tide', 'long-ebb', 'double-sip'],
  focus: ['even-tide', 'four-corners'],
  sleep: ['long-ebb', 'lullaby-count'],
  lift: ['double-sip'],
};

export function patternsFor(intent: BreathIntent): BreathPattern[] {
  return (INTENT_ORDER[intent] ?? []).map(getPattern);
}

/** Lengths to offer for a pattern: 1, 3 and 5 minutes, or the one capped length ("4 rounds"). */
export function lengthsFor(p: BreathPattern, opts?: PaceOpts): { seconds: number; label: string }[] {
  if (p.maxCycles) {
    return [{ seconds: (p.maxCycles * cycleMs(p, opts)) / 1000, label: `${p.maxCycles} rounds` }];
  }
  return BREATH_LENGTHS.map((seconds) => ({ seconds, label: `${Math.round(seconds / 60)} min` }));
}
