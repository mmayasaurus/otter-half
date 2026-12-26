// Where every card of a hand goes. Pure: Hand.tsx measures and draws, this file decides.

export interface HandLayoutInput {
  /** Number of cards. */
  n: number;
  /** Room for the cards in px (the hand's box without its side padding). */
  width: number;
  /** Card width and height. */
  card: number;
  height: number;
  /** Smallest strip that keeps an index readable. */
  minStrip: number;
  overflow?: 'rows' | 'scroll';
  /** Sizes of the meld groups at the start of the hand. */
  groups?: number[];
  /** Left-handed: the first card of the fan is on top instead of the last. */
  mirrored?: boolean;
  /** Reduced motion: no arc. */
  flat?: boolean;
}

export interface HandSlot {
  x: number;
  y: number;
  /** Degrees. */
  rotate: number;
  z: number;
  row: number;
}

export interface HandLayout {
  mode: 'row' | 'rows' | 'scroll';
  perRow: number;
  /** Cards in each row, back row first. */
  rows: number[];
  slots: HandSlot[];
  /** Distance between neighbours in each row. */
  strips: number[];
  /** Size of the whole arrangement; wider than `width` only when scrolling. */
  contentWidth: number;
  contentHeight: number;
  /**
   * One line for each meld group; a group split over two rows gets one per row. The last row has its lines below. A row
   * with another one in front of it has them above: below, they would run across the faces of the front row.
   */
  brackets: { x: number; y: number; width: number; group: number; side: 'below' | 'above' }[];
}

export const ROW_DROP = 46;
export const SCROLL_STRIP = 34;
export const GROUP_GAP = 8;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export function layoutHand(input: HandLayoutInput): HandLayout {
  const { n, width, card, height, minStrip } = input;
  const perRow = Math.max(1, Math.floor((width - card) / minStrip) + 1);

  // groupOf[i]: which meld group card i belongs to, -1 for the loose cards at the end
  const groupOf: number[] = [];
  (input.groups ?? []).forEach((size, g) => {
    for (let k = 0; k < size && groupOf.length < n; k++) groupOf.push(g);
  });
  while (groupOf.length < n) groupOf.push(-1);
  const startsGroup = (i: number): boolean => i > 0 && groupOf[i] !== groupOf[i - 1];

  const mode = n <= perRow ? 'row' : n <= 2 * perRow && input.overflow !== 'scroll' ? 'rows' : 'scroll';

  let rows = [n];
  if (mode === 'rows') {
    const half = Math.ceil(n / 2);
    const fits = (at: number): boolean => at >= 1 && at <= perRow && n - at >= 1 && n - at <= perRow;
    let split = half;
    for (const off of [0, -1, 1, -2, 2]) {
      if (startsGroup(half + off) && fits(half + off)) {
        split = half + off;
        break;
      }
    }
    rows = [split, n - split];
  }

  const slots: HandSlot[] = [];
  const strips: number[] = [];
  const brackets: HandLayout['brackets'] = [];
  const sideOf = (row: number): 'below' | 'above' => (row < rows.length - 1 ? 'above' : 'below');
  const lineY = (row: number): number => (sideOf(row) === 'above' ? row * ROW_DROP - 4 : row * ROW_DROP + height + 5);
  const grouped = groupOf.some((g) => g >= 0);
  let contentWidth = width;
  let maxDrop = 0;
  let first = 0;

  rows.forEach((count, row) => {
    const gaps = Array.from({ length: count }, (_, k) => k > 0 && startsGroup(first + k)).filter(Boolean).length;
    // Meld gaps give way before a strip drops under its minimum.
    const gap = gaps === 0 ? 0 : mode === 'scroll' ? GROUP_GAP : clamp((width - card - (count - 1) * minStrip) / gaps, 0, GROUP_GAP);
    const strip =
      mode === 'scroll' ? Math.max(SCROLL_STRIP, minStrip) : count > 1 ? clamp((width - card - gap * gaps) / (count - 1), minStrip, card + 6) : 0;
    strips.push(strip);
    const span = card + strip * Math.max(0, count - 1) + gap * gaps;
    const left = mode === 'scroll' ? 0 : (width - span) / 2;
    if (mode === 'scroll') contentWidth = Math.max(width, span);
    const arc = mode === 'row' && !input.flat && !grouped && count > 1 ? Math.min(2, 14 / (count - 1)) : 0;
    let x = left;
    for (let k = 0; k < count; k++) {
      const i = first + k;
      if (k > 0) x += strip + (startsGroup(i) ? gap : 0);
      const rotate = (k - (count - 1) / 2) * arc;
      const drop = 0.35 * rotate * rotate;
      maxDrop = Math.max(maxDrop, drop);
      slots.push({ x, y: row * ROW_DROP + drop, rotate, z: row * n + (input.mirrored ? count - 1 - k : k) + 1, row });
      const g = groupOf[i]!;
      if (g < 0) continue;
      const line = brackets[brackets.length - 1];
      const y = lineY(row);
      if (line && line.group === g && line.y === y) line.width = x + card - line.x;
      else brackets.push({ x, y, width: card, group: g, side: sideOf(row) });
    }
    first += count;
  });

  // Lines cover only what is visible of their group: the neighbour on top hides the rest.
  for (let i = 0; i + 1 < brackets.length; i++) {
    const a = brackets[i]!;
    const b = brackets[i + 1]!;
    if (a.y !== b.y) continue;
    if (input.mirrored) {
      const end = b.x + b.width;
      b.x = Math.max(b.x, a.x + a.width + 6);
      b.width = Math.max(12, end - b.x);
    } else a.width = Math.min(a.width, Math.max(12, b.x - 6 - a.x));
  }
  const looseSlot = slots[groupOf.indexOf(-1)];
  const lastLine = brackets[brackets.length - 1];
  if (!input.mirrored && lastLine && looseSlot && lineY(looseSlot.row) === lastLine.y) {
    lastLine.width = Math.min(lastLine.width, Math.max(12, looseSlot.x - 6 - lastLine.x));
  }

  return {
    mode,
    perRow,
    rows,
    slots,
    strips,
    contentWidth,
    contentHeight: (rows.length - 1) * ROW_DROP + height + maxDrop + (grouped ? 9 : 0),
    brackets,
  };
}

/** The slot nearest to a point (card top-left coordinates): where a dragged card would land. Its height picks the row first. */
export function nearestSlot(layout: HandLayout, x: number, y: number, from: number, to: number): number {
  let best = from;
  let bestDistance = Infinity;
  for (let i = from; i <= to; i++) {
    const s = layout.slots[i];
    if (!s) continue;
    const row = Math.abs(s.row * ROW_DROP - clamp(y, 0, (layout.rows.length - 1) * ROW_DROP));
    const d = row * 1000 + Math.abs(s.x - x);
    if (d < bestDistance) {
      best = i;
      bestDistance = d;
    }
  }
  return best;
}
