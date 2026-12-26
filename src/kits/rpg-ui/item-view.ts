import { itemStatPct, type Id, type ItemInstance } from '@/kits/rpg-engine';
import { COPY, STAT_LABEL, say } from './copy';

type Stat = keyof typeof STAT_LABEL;
export interface ItemCompare {
  kind: 'same-stat' | 'swap';
  /** Direction of a same-stat change; 'swap' when the stats differ. */
  dir: 'up' | 'down' | 'same' | 'swap';
  /** This one minus the worn one; 0 for a swap. */
  delta: number;
  /** The verdict in words: "+4 Power", "Same Ward", "Swaps Ward +8 for Power +11". */
  text: string;
  gains?: Id;
  givesUp?: Id;
}

/** `a` is the item in hand, `b` the one worn. Values default to the engine's effective stat. */
export function compareItems(a: ItemInstance, b: ItemInstance, aValue = itemStatPct(a), bValue = itemStatPct(b)): ItemCompare {
  const traits = a.traitId === b.traitId ? {} : { ...(a.traitId && { gains: a.traitId }), ...(b.traitId && { givesUp: b.traitId }) };
  const stat = STAT_LABEL[a.stat.id as Stat];
  if (a.stat.id !== b.stat.id) {
    const text = say(COPY.swaps, { worn: STAT_LABEL[b.stat.id as Stat], b: bValue, next: stat, a: aValue });
    return { kind: 'swap', dir: 'swap', delta: 0, text, ...traits };
  }
  const delta = aValue - bValue;
  const line = delta > 0 ? COPY.deltaUp : delta < 0 ? COPY.deltaDown : COPY.deltaSame;
  return { kind: 'same-stat', dir: delta > 0 ? 'up' : delta < 0 ? 'down' : 'same', delta, text: say(line, { n: Math.abs(delta), stat }), ...traits };
}
