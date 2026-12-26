// Finding places on the table. A zone is any element with data-tc-zone; inside it, slots carry data-tc-slot,
// visible cards data-tc-card, and data-tc-land marks where the zone's next card would come to rest.
import type { CardAnim, CardId, ZoneRef } from './types';

export interface Spot {
  /** Centre, relative to the layer. */
  x: number;
  y: number;
  /** Width of the card there. */
  width: number;
  /** The card or slot element itself, when the reference named one. */
  source: HTMLElement | null;
}

/** "Discard pile" -> "discard-pile" */
export function zoneName(label: string): string {
  return label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function withAttribute(root: ParentNode & Element, name: string, value?: string): HTMLElement | null {
  const match = (el: Element): boolean => (value === undefined ? el.hasAttribute(name) : el.getAttribute(name) === value);
  if (match(root)) return root as HTMLElement;
  for (const el of root.querySelectorAll(`[${name}]`)) if (match(el)) return el as HTMLElement;
  return null;
}

/** Layout width, unaffected by the tilt or lift of the card. */
function cardWidth(el: HTMLElement, fallback: number): number {
  return el.offsetWidth > 0 ? el.offsetWidth : fallback;
}

/**
 * Under reduced motion the app's stylesheet shortens every transition to 0.01 ms, which also gives one to elements
 * that never had any (transition-property is `all` by default). Whatever was just drawn then still measures at its
 * old place. This jumps those transitions to their end, so the next measurement is the true one.
 */
export function settleTransitions(root: Element): void {
  if (typeof CSSTransition === 'undefined' || !root.getAnimations) return;
  for (const a of root.getAnimations({ subtree: true })) if (a instanceof CSSTransition) a.finish();
}

/** `root` must contain every zone; `origin` is the layer's box. Null when the reference leads nowhere. */
export function resolveZone(root: Element, origin: DOMRect, ref: ZoneRef, fallbackWidth: number): Spot | null {
  const { zone, slot, card } = typeof ref === 'string' ? { zone: ref, slot: undefined, card: undefined } : ref;
  const zoneEl = withAttribute(root, 'data-tc-zone', zone);
  if (!zoneEl) return null;
  const at = (el: HTMLElement, width: number, source: HTMLElement | null): Spot => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2 - origin.left, y: r.top + r.height / 2 - origin.top, width, source };
  };
  if (card !== undefined || slot !== undefined) {
    const el = card !== undefined ? withAttribute(zoneEl, 'data-tc-card', String(card)) : withAttribute(zoneEl, 'data-tc-slot', String(slot));
    return el ? at(el, cardWidth(el, fallbackWidth), el) : null;
  }
  const land = withAttribute(zoneEl, 'data-tc-land');
  return land ? at(land, cardWidth(land, fallbackWidth), null) : at(zoneEl, fallbackWidth, null);
}

/**
 * Where a deal into an empty zone puts its cards: side by side across the zone, the way the hand will show them,
 * instead of all on one spot. Offsets from the landing point; null when the zone already holds cards.
 */
export function dealSpread(root: Element, zone: string, n: number, cardWidthPx: number): number[] | null {
  const el = withAttribute(root, 'data-tc-zone', zone);
  const widest = Number(el?.getAttribute('data-tc-spread') ?? 0);
  if (!el || !(widest > 0) || n < 2 || el.querySelector('[data-tc-card],[data-tc-slot]')) return null;
  const strip = Math.max(0, Math.min(widest, (el.clientWidth - 24 - cardWidthPx) / (n - 1)));
  return Array.from({ length: n }, (_, k) => (k - (n - 1) / 2) * strip);
}

/** The steps of an opening deal: one `deal` per card, round-robin over the zones, all staggered. */
export function dealAnims(from: ZoneRef, to: { zone: string; cards: CardId[] }[]): CardAnim[] {
  const out: CardAnim[] = [];
  const rounds = Math.max(0, ...to.map((z) => z.cards.length));
  for (let i = 0; i < rounds; i++) {
    for (const z of to) {
      const card = z.cards[i];
      if (card !== undefined) out.push({ t: 'deal', card, from, to: z.zone, stagger: true });
    }
  }
  return out;
}
