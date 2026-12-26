// The one place that touches a dictionary. Board words go to `lex`, "is it a rare one" goes to `core`.
import { useMemo, useSyncExternalStore } from 'react';
import { loadDictionary, useDictionary } from '@/kits/word-kit';
import type { Dictionary } from '@/kits/word-kit';
import { createTileLexicon } from '@/kits/word-tiles-kit';
import type { TileLexicon } from '@/kits/word-tiles-kit';

/** The long list costs about 20 MB of memory and only matters for runs of nine letters: once per session, on demand. */
let long: { status: 'none' | 'loading' | 'ready' | 'failed'; dict: Dictionary | null } = { status: 'none', dict: null };
const listeners = new Set<() => void>();
function setLong(next: typeof long): void {
  long = next;
  listeners.forEach((fn) => fn());
}
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

function needLong(): void {
  if (long.status !== 'none') return;
  setLong({ status: 'loading', dict: null });
  loadDictionary('long').then(
    (dict) => setLong({ status: 'ready', dict }),
    // Without it the kit's eight-letter limit applies, and a vouch still works.
    () => setLong({ status: 'failed', dict: null }),
  );
}

export interface TileWords {
  lex: TileLexicon | null;
  core: Dictionary | null;
  status: 'loading' | 'ready' | 'error';
  /** Goes up whenever a word is vouched for. */
  rev: number;
  retry(): void;
  needLong(): void;
  /** Long words cannot be judged yet, but soon. */
  longPending: boolean;
}

export function useTileLexicon(): TileWords {
  const { dict: core, status, retry, lexiconRev: rev } = useDictionary('core');
  const extra = useSyncExternalStore(subscribe, () => long, () => long);
  const lex = useMemo(() => (core ? createTileLexicon(core, extra.dict ?? undefined) : null), [core, extra.dict]);
  const longPending = extra.status === 'none' || extra.status === 'loading';
  return useMemo(() => ({ lex, core, status, rev, retry, needLong, longPending }), [lex, core, status, rev, retry, longPending]);
}
