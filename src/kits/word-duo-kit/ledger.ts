// Device ledger (spec 4.8): a capped list of the most recent once-keys, kept on this device only.
// Losing it costs at most a replayed curtain; it never costs or duplicates currency.
import { getPref, setPref } from '@/core/prefs';
import { LEDGER_MAX } from './config';

export const LEDGER_PREF = 'word-duo.ledger';
export const NO_KEYS: string[] = [];

export interface Ledger {
  has(key: string): boolean;
  /** Remembers the key; the oldest one is evicted beyond the cap. Adding a known key changes nothing. */
  add(key: string): void;
}

export interface LedgerStore {
  read(): string[];
  write(keys: string[]): void;
}

export function createLedger(store: LedgerStore, max = LEDGER_MAX): Ledger {
  const read = (): string[] => {
    const keys = store.read();
    return Array.isArray(keys) ? keys : NO_KEYS;
  };
  return {
    has: (key) => read().includes(key),
    add(key) {
      const keys = read();
      if (keys.includes(key)) return;
      store.write([...keys, key].slice(-max));
    },
  };
}

export const deviceLedger: Ledger = createLedger({
  read: () => getPref<string[]>(LEDGER_PREF, NO_KEYS),
  write: (keys) => setPref(LEDGER_PREF, keys),
});

export function seenKey(moduleId: string, roundId: string): string {
  return `seen|${moduleId}|${roundId}`;
}
