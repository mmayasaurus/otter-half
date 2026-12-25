/** Splits a newest-first list into runs that share a local day. */
export function groupByDay<T>(items: readonly T[], at: (item: T) => number, keyOf: (ts: number) => string): Array<{ key: string; at: number; items: T[] }> {
  const groups: Array<{ key: string; at: number; items: T[] }> = [];
  for (const item of items) {
    const ts = at(item);
    const key = keyOf(ts);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(item);
    else groups.push({ key, at: ts, items: [item] });
  }
  return groups;
}
