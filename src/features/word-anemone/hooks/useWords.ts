// The word lists: the everyday one first, then the long words in the background.
import { useEffect, useMemo, useState } from 'react';
import { loadDictionary, useDictionary } from '@/kits/word-kit';
import type { Dictionary } from '@/kits/word-kit';
import { solveRing } from '@/kits/word-puzzle-kit';
import type { RingSolution } from '@/kits/word-puzzle-kit';
import { puzzleOf } from '../logic/ring';

export interface Words {
  /** what an entry is checked against: 2 to 15 letters once the long list is in, else 3 to 8 */
  dict: Dictionary | null;
  /** what rings are solved with, so that counts do not move when the long list arrives */
  core: Dictionary | null;
  hasLong: boolean;
  status: 'loading' | 'ready' | 'error';
  retry(): void;
}

const LONG_DELAY_MS = 1500;

export function useWords(): Words {
  const { dict: core, status, retry } = useDictionary('core');
  const [long, setLong] = useState<Dictionary | null>(null);
  useEffect(() => {
    if (!core || long) return;
    let alive = true;
    const timer = setTimeout(() => {
      loadDictionary('long').then(
        (dict) => alive && setLong(dict),
        // Offline on a first visit, for instance: words of nine letters and more simply stay out of reach.
        (error: unknown) => console.info('word-anemone: playing without the long words', error),
      );
    }, LONG_DELAY_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [core, long]);
  return useMemo(() => ({ dict: long ?? core, core, hasLong: long !== null, status, retry }), [long, core, status, retry]);
}

export interface Solved extends RingSolution {
  everyday: ReadonlySet<string>;
}
export function useSolved(core: Dictionary | null, letters: string | null): Solved | null {
  return useMemo(() => {
    if (!core || !letters) return null;
    const solution = solveRing(core, puzzleOf(letters));
    return { ...solution, everyday: new Set(solution.required) };
  }, [core, letters]);
}
