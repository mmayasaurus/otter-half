// Fetches and builds dictionaries, once per scope, and tells the hooks when something changed.
import { SCOPE_ASSETS } from './assets';
import { createDictionary } from './dictionary';
import { clearLoaded, loadedFor, setLoaded } from './loaded';
import { DictionaryLoadError } from './types';
import type { DictScope, Dictionary, LexiconView } from './types';
import { DICT_VERSION, expectedSize } from './version';

/** Reads one asset as text. Rejects with DictionaryLoadError. */
export type AssetReader = (url: string) => Promise<string>;

const isOffline = (): boolean => typeof navigator !== 'undefined' && navigator.onLine === false;

export const fetchText: AssetReader = async (url) => {
  try {
    const response = await fetch(url);
    // After a deploy the host answers old asset URLs with the app's own HTML page.
    if (!response.ok || (response.headers.get('content-type') ?? '').includes('text/html')) {
      throw new DictionaryLoadError('stale', `${url} answered ${response.status} without the word list`);
    }
    return await response.text();
  } catch (error) {
    if (error instanceof DictionaryLoadError) throw error;
    throw new DictionaryLoadError(isOffline() ? 'offline' : 'network', `Could not fetch ${url}`);
  }
};

export interface DictionaryState {
  dict: Dictionary | null;
  status: 'loading' | 'ready' | 'error';
  error: DictionaryLoadError | null;
}

export interface Loader {
  load(scope?: DictScope): Promise<Dictionary>;
  /** Stable between changes, for useSyncExternalStore. */
  state(scope: DictScope): DictionaryState;
  subscribe(cb: () => void): () => void;
}

const LOADING: DictionaryState = { dict: null, status: 'loading', error: null };

export interface LoaderOptions {
  read?: AssetReader;
  lexicon?: LexiconView;
  /** Runs on the first call of load(). The dictionary never waits for it. */
  onFirstLoad?: () => void;
  onLoaded?: () => void;
}

export function createLoader({ read = fetchText, lexicon, onFirstLoad, onLoaded }: LoaderOptions = {}): Loader {
  const inFlight = new Map<DictScope, Promise<Dictionary>>();
  const errors = new Map<DictScope, DictionaryLoadError>();
  const states = new Map<DictScope, DictionaryState>();
  const subscribers = new Set<() => void>();
  let called = false;

  const changed = (): void => {
    states.clear();
    for (const cb of [...subscribers]) cb();
  };

  const build = async (scope: DictScope): Promise<Dictionary> => {
    const assets = SCOPE_ASSETS[scope];
    const [base, common, familiar, deny, extra] = await Promise.all([
      Promise.all(assets.base.map(read)),
      Promise.all(assets.common.map(read)),
      read(assets.familiar),
      read(assets.deny),
      Promise.all(assets.extra.map(read)),
    ]);
    const dict = createDictionary({
      scope, version: DICT_VERSION, base, common: common.join('\n'), familiar, deny, extra: extra.join('\n'), lexicon,
    });
    if (dict.size !== expectedSize(scope)) {
      throw new DictionaryLoadError('corrupt', `Expected ${expectedSize(scope)} words, got ${dict.size}`);
    }
    return dict;
  };

  return {
    load(scope = 'core') {
      if (!called) {
        called = true;
        onFirstLoad?.();
      }
      const ready = loadedFor(scope);
      if (ready) return Promise.resolve(ready);
      const running = inFlight.get(scope);
      if (running) return running;
      const job = build(scope).then(
        (dict) => {
          inFlight.delete(scope);
          setLoaded(dict);
          changed();
          onLoaded?.();
          return dict;
        },
        (reason: unknown) => {
          const error = reason instanceof DictionaryLoadError ? reason : new DictionaryLoadError('corrupt', String(reason));
          inFlight.delete(scope);
          errors.set(scope, error);
          changed();
          throw error;
        },
      );
      inFlight.set(scope, job);
      if (errors.delete(scope)) changed();
      return job;
    },
    state(scope) {
      let state = states.get(scope);
      if (!state) {
        const dict = loadedFor(scope);
        const error = errors.get(scope) ?? null;
        state = dict ? { dict, status: 'ready', error: null } : error ? { dict: null, status: 'error', error } : LOADING;
        states.set(scope, state);
      }
      return state;
    },
    subscribe(cb) {
      subscribers.add(cb);
      return () => {
        subscribers.delete(cb);
      };
    },
  };
}

/** Tests only: forget the shared dictionary. */
export const resetLoaded = clearLoaded;
