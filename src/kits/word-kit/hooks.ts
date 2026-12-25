import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { useConnection, useSession } from '@/core/sdk';
import { finds, lexicon, loader } from './runtime';
import type { AskOutcome, DeepFind, DictScope, Dictionary, DictionaryLoadError, LexiconEntry, Word } from './types';

const UPGRADE_DELAY_MS = 1200;
let upgradeScheduled = false;

/** After the quick five-letter start, fetch the core dictionary when the phone is idle (not on data saver). */
function scheduleUpgrade(): void {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (upgradeScheduled || connection?.saveData) return;
  upgradeScheduled = true;
  const run = (): void => {
    // A failed upgrade costs nothing: the five-letter dictionary stays, and the next game that needs core retries.
    loader.load('core').catch(() => {
      upgradeScheduled = false;
    });
  };
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(run);
  else setTimeout(run, UPGRADE_DELAY_MS);
}

export function useDictionary(scope: DictScope = 'core'): {
  dict: Dictionary | null;
  status: 'loading' | 'ready' | 'error';
  error: DictionaryLoadError | null;
  retry(): void;
  /** Goes up whenever the vouched words change; use it as a memo dependency. */
  lexiconRev: number;
} {
  const state = useSyncExternalStore(loader.subscribe, () => loader.state(scope), () => loader.state(scope));
  const lexiconRev = useSyncExternalStore(lexicon.subscribe, () => lexicon.snapshot().rev, () => 0);
  // The failure is already in `state.error`; the rejection itself needs no second handler.
  const retry = useCallback(() => void loader.load(scope).catch(() => undefined), [scope]);
  useEffect(retry, [retry]);

  const ready = state.status === 'ready';
  useEffect(() => {
    if (scope === 'five' && ready) scheduleUpgrade();
  }, [scope, ready]);
  return useMemo(() => ({ ...state, retry, lexiconRev }), [state, retry, lexiconRev]);
}

const ask = (word: Word, moduleId: string): Promise<AskOutcome> => lexicon.ask(word, moduleId);
const decide = (word: Word, status: 'vouched' | 'declined'): Promise<void> => lexicon.decide(word, status);
const remove = (word: Word): Promise<void> => lexicon.remove(word);

export function useLexicon(): {
  /** Everything, newest ask first. */
  entries: LexiconEntry[];
  /** Alphabetical. */
  vouched: LexiconEntry[];
  /** Asked by my partner, oldest first. */
  pendingForMe: LexiconEntry[];
  /** Asked by me, still waiting. */
  pendingMine: LexiconEntry[];
  stateOf(word: Word): LexiconEntry | undefined;
  ask(word: Word, moduleId: string): Promise<AskOutcome>;
  decide(word: Word, status: 'vouched' | 'declined'): Promise<void>;
  remove(word: Word): Promise<void>;
} {
  const me = useSession().me?.id;
  const snapshot = useSyncExternalStore(lexicon.subscribe, lexicon.snapshot, lexicon.snapshot);
  useEffect(() => lexicon.start(), []);
  return useMemo(() => {
    const { entries, byWord } = snapshot;
    const oldestFirst = [...entries].reverse().filter((entry) => entry.status === 'asked');
    return {
      entries,
      vouched: entries.filter((entry) => entry.status === 'vouched').sort((a, b) => (a.word < b.word ? -1 : 1)),
      pendingForMe: oldestFirst.filter((entry) => entry.askedBy !== me),
      pendingMine: oldestFirst.filter((entry) => entry.askedBy === me),
      stateOf: (word) => byWord.get(word),
      ask,
      decide,
      remove,
    };
  }, [snapshot, me]);
}

function useFindsSnapshot(): ReturnType<typeof finds.snapshot> {
  const { online } = useConnection();
  // On mount, and again whenever the connection comes back.
  useEffect(() => void finds.flush(), [online]);
  return useSyncExternalStore(finds.subscribe, finds.snapshot, finds.snapshot);
}

/** Every deep find of the Raft, newest first, live on both phones. */
export function useFinds(): DeepFind[] {
  return useFindsSnapshot().finds;
}

/** `queued`: found offline on this phone, not delivered yet (not part of `count`). */
export function useFindStats(): { count: number; mine: number; theirs: number; queued: number } {
  const me = useSession().me?.id;
  const { finds: all, queued } = useFindsSnapshot();
  return useMemo(() => {
    const mine = all.filter((find) => find.foundBy === me).length;
    return { count: all.length, mine, theirs: all.length - mine, queued };
  }, [all, me, queued]);
}
