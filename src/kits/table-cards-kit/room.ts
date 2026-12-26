// Room for cards on their way to a meld row. The row opens a gap of the right size before the flight starts, so the
// cards land where the row will draw them and nothing jumps when the next position arrives.
import { animate } from './animate';
import { layoffs, meldKind } from './melds';
import { HIDDEN, type CardAnim, type CardId } from './types';
import { findZone, type Spot } from './zones';

/** Padding of a group in MeldRow (Tailwind's p-0.5). */
export const GROUP_PAD = 2;
const SHIFT_MS = 180;

interface Group {
  el: HTMLElement;
  /** Everything it will hold, in the order it will be drawn. */
  cards: CardId[];
}

export interface Rooms {
  /** Where this step's card will be drawn; null for a step that does not go to a meld row. */
  spotFor(step: CardAnim, origin: DOMRect): Spot | null;
  /** Lets the melds that had to move over slide there. Call after everything has been measured. */
  slide(): void;
  clear(): void;
}

const isMeld = (cards: CardId[]): boolean => !cards.includes(HIDDEN) && meldKind(cards, { aceHigh: 'both' }) !== null;

/** Whether `card` belongs to the group being laid, or starts the next one. */
function continues(cards: CardId[], card: CardId): boolean {
  return cards.length < 3 || !isMeld(cards) || isMeld([...cards, card]);
}

export function makeRoom(root: Element, steps: readonly CardAnim[]): Rooms {
  const undo: (() => void)[] = [];
  const groupOf = new Map<CardAnim, { group: Group; zone: HTMLElement }>();
  const laying = new Map<HTMLElement, Group>(); // the new meld each row is receiving
  const known = new Map<HTMLElement, Group>(); // melds already there that grow
  const before = new Map<HTMLElement, DOMRect>();

  for (const step of steps) {
    if (step.t === 'flip' || step.t === 'collect' || step.t === 'bounce') continue;
    const to = typeof step.to === 'string' ? { zone: step.to } : step.to;
    const zone = findZone(root, to.zone);
    const strip = Number(zone?.dataset.tcStrip);
    const width = Number(zone?.dataset.tcWidth);
    if (!zone || !strip || to.slot !== undefined) continue;
    for (const el of zone.querySelectorAll<HTMLElement>('[data-tc-group]')) if (!before.has(el)) before.set(el, el.getBoundingClientRect());

    if (to.card === undefined) {
      let group = laying.get(zone);
      if (!group || !continues(group.cards, step.card)) {
        const marker = zone.querySelector<HTMLElement>('[data-tc-land]');
        if (!marker) continue;
        const room = document.createElement('span');
        room.setAttribute('data-tc-room', '');
        room.setAttribute('aria-hidden', 'true');
        room.style.flex = 'none';
        room.style.height = `${zone.dataset.tcTall}px`;
        marker.before(room);
        undo.push(() => room.remove());
        group = { el: room, cards: [] };
        laying.set(zone, group);
      }
      group.cards.push(step.card);
      group.el.style.width = `${width + strip * (group.cards.length - 1) + 2 * GROUP_PAD}px`;
      groupOf.set(step, { group, zone });
      continue;
    }

    // A card laid off on a meld that is already there: it is named by any card in it.
    const el = zone.querySelector(`[data-tc-card="${to.card}"]`)?.closest<HTMLElement>('[data-tc-group]');
    if (!el || step.card === HIDDEN) continue;
    const group = known.get(el) ?? { el, cards: [...el.querySelectorAll<HTMLElement>('[data-tc-card]')].map((c) => Number(c.dataset.tcCard)) };
    if (!isMeld(group.cards)) continue;
    const { melds, left } = layoffs([step.card], [group.cards], { aceHigh: 'both' });
    if (left.length > 0) continue;
    if (!known.has(el)) {
      known.set(el, group);
      const { paddingLeft, paddingRight } = el.style;
      undo.push(() => Object.assign(el.style, { paddingLeft, paddingRight }));
    }
    group.cards = melds[0]!;
    const side = group.cards[0] === step.card ? 'paddingLeft' : 'paddingRight';
    el.style[side] = `${(parseFloat(el.style[side]) || GROUP_PAD) + strip}px`;
    groupOf.set(step, { group, zone });
  }

  return {
    spotFor(step, origin) {
      const at = groupOf.get(step);
      if (!at) return null;
      const { group, zone } = at;
      const width = Number(zone.dataset.tcWidth);
      const height = Number(zone.dataset.tcHeight);
      const right = GROUP_PAD + group.cards.indexOf(step.card) * Number(zone.dataset.tcStrip) + width / 2;
      const down = GROUP_PAD + height / 2;
      const r = group.el.getBoundingClientRect();
      const turned = zone.hasAttribute('data-tc-turned');
      return {
        x: (turned ? r.right - right : r.left + right) - origin.left,
        y: (turned ? r.bottom - down : r.top + down) - origin.top,
        width, tilt: 0, source: null,
      };
    },
    slide() {
      for (const [el, was] of before) {
        const is = el.getBoundingClientRect();
        const sign = el.closest('[data-tc-turned]') ? -1 : 1;
        // Compare the first card, not the box: a meld that opens on its left has not moved its cards by the padding.
        const pad = (parseFloat(el.style.paddingLeft) || GROUP_PAD) - GROUP_PAD;
        const dx = sign > 0 ? was.left - is.left - pad : -(was.right - is.right) - pad;
        const dy = sign * (was.top - is.top);
        if (Math.abs(dx) + Math.abs(dy) > 0.5) animate(el, { translate: [`${dx}px ${dy}px`, '0px 0px'] }, { duration: SHIFT_MS, easing: 'cubic-bezier(.22,1,.36,1)' });
      }
    },
    clear() {
      undo.reverse().forEach((f) => f());
      undo.length = 0;
    },
  };
}
