// Test only: a toy collection with two breaking changes, so the migration machinery has real hops to prove itself on.
import type { Hop } from '../../migrations';

/** v1 `{ name, cups: 'three' }` · v2 counts the cups · v3 keeps them in a list, with a lid. */
export const TEAPOT_V = 3;
export const TEAPOT_HOPS: readonly Hop[] = [
  (d) => ({ ...d, cups: ['none', 'one', 'two', 'three'].indexOf(String(d.cups)) }),
  ({ cups, ...d }) => ({ ...d, poured: Array.from({ length: Number(cups) }, () => 'full'), lid: true }),
];
export const TEAPOTS = {
  v1: { v: 1, name: 'Dented', cups: 'three' },
  v2: { v: 2, name: 'Dented', cups: 3 },
  v3: { v: 3, name: 'Dented', poured: ['full', 'full', 'full'], lid: true },
} as const;
