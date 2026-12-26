// Endings found: ours, and mine with Barnacle. Resting tales leave no trace (spec 3.11).
import { useCallback, useMemo } from 'react';
import { useMySetting } from '@/core/services';
import { MY_SEEN } from '../config';
import type { TaleCard } from '../content';
import { endingKey, parseEndingKey } from '../logic/shelf';
import type { TaleEnding } from '../types';
import { useRuns, useShelf, useSoloRuns, useTaleFiles } from './useShelf';

export interface FoundEnding {
  key: string;
  card: TaleCard;
  ending: TaleEnding;
  /** When it was found first. */
  first: number;
  /** Runs that reached it, newest first. */
  runs: { id: string; at: number }[];
}

export function useEndings(whose: 'ours' | 'mine'): { endings: FoundEnding[]; status: 'loading' | 'ready' | 'stuck'; retry: () => void } {
  const shelf = useShelf();
  const ours = useRuns();
  const solo = useSoloRuns();
  const runs: readonly { id: string; taleId: string; endingId: string; at: number }[] = whose === 'ours' ? ours.runs : solo.finished;
  const cards = useMemo(() => new Map(shelf.cards.map((c) => [c.id, c])), [shelf.cards]);
  const ids = useMemo(() => [...new Set(runs.map((r) => r.taleId))].filter((id) => cards.has(id)), [runs, cards]);
  const files = useTaleFiles(ids);
  const ready = shelf.status === 'ready' && files.status === 'ready' && !(whose === 'ours' ? ours.loading : solo.loading);
  const endings = useMemo(() => {
    if (!ready) return [];
    const found = new Map<string, FoundEnding>();
    for (const r of runs) {
      const card = cards.get(r.taleId);
      const ending = files.tales.get(r.taleId)?.nodes.find((n) => n.ending?.id === r.endingId)?.ending;
      if (!card || !ending) continue;
      const key = endingKey(r.taleId, r.endingId);
      const known = found.get(key);
      if (known) { known.runs.push({ id: r.id, at: r.at }); known.first = Math.min(known.first, r.at); }
      else found.set(key, { key, card, ending, first: r.at, runs: [{ id: r.id, at: r.at }] });
    }
    return [...found.values()].sort((x, y) => y.first - x.first || (x.key < y.key ? -1 : 1));
  }, [ready, runs, cards, files.tales]);
  const stuck = shelf.status === 'error' || files.status === 'stuck';
  const { retry: again } = shelf;
  const { retry: reload } = files;
  return { endings, status: ready ? 'ready' : stuck ? 'stuck' : 'loading', retry: useCallback(() => { again(); reload(); }, [again, reload]) };
}

/** Which of our endings I have opened. */
export function useSeenEndings(): { isNew: (key: string) => boolean; see: (key: string) => void } {
  const [seen, setSeen] = useMySetting<string[]>(MY_SEEN, []);
  return {
    isNew: (key) => !seen.includes(key),
    see: useCallback((key) => {
      if (parseEndingKey(key) && !seen.includes(key)) void setSeen([...seen, key]);
    }, [seen, setSeen]),
  };
}
