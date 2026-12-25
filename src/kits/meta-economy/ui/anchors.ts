// Where the wallet chips are on screen, so a reward chip can fly to the right one.
import type { CurrencyKind } from '@/core/ui';

const places = new Map<CurrencyKind, Set<HTMLElement>>();

export function registerAnchor(kind: CurrencyKind, el: HTMLElement): () => void {
  let set = places.get(kind);
  if (!set) places.set(kind, (set = new Set()));
  set.add(el);
  return () => {
    set.delete(el);
  };
}

/** The most recently mounted chip that can be seen, or null. */
export function anchorFor(kind: CurrencyKind): HTMLElement | null {
  const visible = [...(places.get(kind) ?? [])].filter((el) => {
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.bottom > 0 && box.top < window.innerHeight;
  });
  return visible[visible.length - 1] ?? null;
}
