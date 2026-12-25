// Hand-drawn boards for the unit tests. '*' = urchin, anything else = sand. Only tests import this file.
import { newPool, type PoolState } from './pool';
import { countsFor, urchinTotal } from './layout';
import type { BoardSpec } from './spec';

export function drawn(rows: string[]): { spec: BoardSpec; layout: Uint8Array; counts: Uint8Array } {
  const cols = rows[0]!.length;
  const layout = Uint8Array.from(rows.join('').split('').map((ch) => (ch === '*' ? 1 : 0)));
  const spec: BoardSpec = { cols, rows: rows.length, urchins: urchinTotal(layout) };
  return { spec, layout, counts: countsFor(spec, layout) };
}

export function poolOf(rows: string[]): PoolState {
  const { spec, layout, counts } = drawn(rows);
  return newPool(spec, layout, counts);
}

/** A mask from a drawing: 'o' marks the cell. */
export function mask(rows: string[], mark = 'o'): Uint8Array {
  return Uint8Array.from(rows.join('').split('').map((ch) => (ch === mark ? 1 : 0)));
}
