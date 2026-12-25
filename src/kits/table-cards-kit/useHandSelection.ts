// Which cards of a hand are lifted. Local to this phone: never synced, never sent.
import { useCallback, useMemo, useRef, useState } from 'react';
import type { CardId } from './types';

export interface HandSelection {
  selected: CardId[];
  onTap(c: CardId): void;
  onPlay(c: CardId): void;
  clear(): void;
  lifted: CardId | null;
}

export function useHandSelection(o: {
  mode?: 'single' | 'multi';
  playable?: CardId[];
  /** Selection is pruned when a card leaves the hand. */
  cards: CardId[];
  onPlay?(c: CardId): void;
  /** Tapped twice but not playable: call the shell's why(). */
  onIllegal?(c: CardId): void;
}): HandSelection {
  const [picked, setPicked] = useState<CardId[]>([]);
  const held = picked.filter((c) => o.cards.includes(c));
  const signature = held.join();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const selected = useMemo(() => held, [signature]);

  const latest = useRef({ o, selected });
  latest.current = { o, selected };

  const onTap = useCallback((c: CardId) => {
    const { o: now, selected: lifted } = latest.current;
    if (now.mode === 'multi') {
      setPicked(lifted.includes(c) ? lifted.filter((x) => x !== c) : [...lifted, c]);
      return;
    }
    if (!lifted.includes(c)) {
      setPicked([c]);
      return;
    }
    setPicked([]);
    if (now.playable && !now.playable.includes(c)) now.onIllegal?.(c);
  }, []);
  const clear = useCallback(() => setPicked([]), []);
  const onPlay = useCallback((c: CardId) => {
    setPicked([]);
    latest.current.o.onPlay?.(c);
  }, []);

  return { selected, onTap, onPlay, clear, lifted: o.mode !== 'multi' && selected.length === 1 ? selected[0]! : null };
}
