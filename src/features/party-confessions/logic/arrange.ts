// The order of a stack: warm up, peak in the middle, surface light (spec 4.1). Pure.
export interface Arrangeable { depth: number; bottle: boolean }

const depthOf = (c: Arrangeable): number => (c.bottle ? 2 : c.depth);

export function arrange<T extends Arrangeable>(cards: readonly T[]): T[] {
  const n = cards.length;
  if (n < 3) return [...cards];
  const sorted = [...cards].sort((x, y) => depthOf(x) - depthOf(y)); // stable
  const out = new Array<T>(n);
  sorted.forEach((card, k) => { out[k % 2 === 0 ? k / 2 : n - 1 - (k - 1) / 2] = card; });
  // A bottle never opens or closes a stack: it changes places with the nearest pack card.
  const swapIn = (edge: number, dir: 1 | -1): void => {
    if (!out[edge]!.bottle) return;
    for (let i = edge + dir; i > 0 && i < n - 1; i += dir) {
      if (!out[i]!.bottle) { [out[edge], out[i]] = [out[i]!, out[edge]!]; return; }
    }
  };
  swapIn(0, 1);
  swapIn(n - 1, -1);
  return out;
}
