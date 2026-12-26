// The first of each thing the two of you kept here (spec 4.10). Pure.
import type { Keepsake, KeepsakeKind } from '@/kits/us-common-kit';

const KINDS: readonly [KeepsakeKind, string][] = [
  ['answer', 'First answer kept'],
  ['letter', 'First bottle kept'],
  ['date', 'First date here'],
  ['memory', 'First memory'],
  ['doodle', 'First doodle pinned'],
  ['win', 'First win shared'],
  ['laugh', 'First laugh saved'],
  ['trip', 'First trip'],
  ['gift', 'First gift'],
  ['dream', 'First Someday made real'],
  ['capsule', 'First time capsule'],
];

export interface FirstRow {
  keepsake: Keepsake;
  /** What it was the first of. The couple's own stamped firsts are named by their title alone. */
  label: string;
  named: boolean;
}

export const FIRSTS_SHOWN = 6;

const older = (a: Keepsake, b: Keepsake): number => (a.day === b.day ? a.at - b.at : a.day < b.day ? -1 : 1);

export function firstsOf(all: readonly Keepsake[]): FirstRow[] {
  const sorted = [...all].sort(older);
  const byKind = KINDS.flatMap(([kind, label]) => {
    const keepsake = sorted.find((k) => k.kind === kind);
    return keepsake ? [{ keepsake, label, named: false }] : [];
  });
  return [...byKind, ...sorted.filter((k) => k.kind === 'first').map((keepsake) => ({ keepsake, label: keepsake.title, named: true }))];
}
