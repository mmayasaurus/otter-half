// The rack: pure transitions plus the standard state holder hook.
import { useCallback, useMemo, useRef, useState } from 'react';

export interface RackState {
  order: string[];
  picked: number[];
}

export const rackCore = {
  start: (letters: readonly string[]): RackState => ({ order: [...letters], picked: [] }),
  pick(s: RackState, i: number): RackState {
    if (!Number.isInteger(i) || i < 0 || i >= s.order.length || s.picked.includes(i)) return s;
    return { ...s, picked: [...s.picked, i] };
  },
  unpick(s: RackState, i: number): RackState {
    return s.picked.includes(i) ? { ...s, picked: s.picked.filter((p) => p !== i) } : s;
  },
  backspace: (s: RackState): RackState => (s.picked.length ? { ...s, picked: s.picked.slice(0, -1) } : s),
  clear: (s: RackState): RackState => (s.picked.length ? { ...s, picked: [] } : s),
  /** Permutes only the unpicked positions; tries (up to 5 times) not to hand back the same order. */
  shuffle(s: RackState, random: () => number): RackState {
    const free = s.order.map((_, i) => i).filter((i) => !s.picked.includes(i));
    if (new Set(free.map((i) => s.order[i])).size < 2) return s;
    let order = s.order;
    for (let attempt = 0; attempt < 5; attempt++) {
      const pool = free.map((i) => s.order[i]);
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      order = [...s.order];
      free.forEach((slot, i) => { order[slot] = pool[i]; });
      if (order.some((ch, i) => ch !== s.order[i])) break;
    }
    return { ...s, order };
  },
};

export interface Rack {
  /** letters in display order (pass to LetterRack) */
  order: string[];
  picked: number[];
  word: string;
  pick(i: number): void;
  unpick(i: number): void;
  backspace(): void;
  clear(): void;
  /** permutes only unpicked positions; picked letters keep their slots */
  shuffle(): void;
}

/** Holds a rack's display order and picks. Starts over when the letters change (compared by content). */
export function useRack(letters: readonly string[], random: () => number = Math.random): Rack {
  const key = letters.join('|');
  const [held, setHeld] = useState(() => ({ key, rack: rackCore.start(letters) }));
  let rack = held.rack;
  if (held.key !== key) {
    rack = rackCore.start(letters);
    setHeld({ key, rack });
  }
  const randomRef = useRef(random);
  randomRef.current = random;
  const apply = useCallback(
    (fn: (s: RackState) => RackState) =>
      setHeld((h) => {
        const next = fn(h.rack);
        return next === h.rack ? h : { ...h, rack: next };
      }),
    [],
  );
  const actions = useMemo(
    () => ({
      pick: (i: number) => apply((s) => rackCore.pick(s, i)),
      unpick: (i: number) => apply((s) => rackCore.unpick(s, i)),
      backspace: () => apply(rackCore.backspace),
      clear: () => apply(rackCore.clear),
      shuffle: () => apply((s) => rackCore.shuffle(s, randomRef.current)),
    }),
    [apply],
  );
  return useMemo(
    () => ({ order: rack.order, picked: rack.picked, word: rack.picked.map((i) => rack.order[i]).join(''), ...actions }),
    [rack, actions],
  );
}

/**
 * Where each slot's letter came from after a reorder (moves[to] = from), preferring letters that stayed put.
 * Null when the two racks do not hold the same letters.
 */
export function slotMoves(from: readonly string[], to: readonly string[]): number[] | null {
  if (from.length !== to.length) return null;
  const free = new Set(from.map((_, i) => i));
  const moves = to.map((ch, i) => (from[i] === ch && free.delete(i) ? i : -1));
  for (let i = 0; i < to.length; i++) {
    if (moves[i] >= 0) continue;
    const source = [...free].find((f) => from[f] === to[i]);
    if (source === undefined) return null;
    free.delete(source);
    moves[i] = source;
  }
  return moves;
}
