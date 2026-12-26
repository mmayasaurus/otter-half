// The six words, on the phone that made them and nowhere else (spec 4.4): never in a synced document, never in an
// export. They leave with the sign-in: a phone that was signed out must not keep a way back in.
import { useSyncExternalStore } from 'react';
import { del, get, set } from 'idb-keyval';
import { session } from '@/core/sdk';

const KEY = 'oh.locker.raftkey';

export interface StoredKey {
  words: string[];
  madeAt: number;
  /** Whose key it is; a browser can be signed in as somebody else later. */
  member: string;
  /** Which of my keys these words are; the flags document names the one in force. */
  keyId: string;
}

/** undefined: not read yet. */
let current: StoredKey | null | undefined;
const listeners = new Set<() => void>();
let reading: Promise<void> | null = null;

function publish(next: StoredKey | null): void {
  current = next;
  for (const fn of listeners) fn();
}

function readOnce(): Promise<void> {
  reading ??= get<StoredKey>(KEY).then((v) => v ?? null, () => null).then((v) => {
    if (current === undefined) publish(v && Array.isArray(v.words) ? v : null); // a key made meanwhile is newer
  });
  return reading;
}

/** Shows them at once. Where the phone refuses to store them, they last until the app closes. */
export async function storeWords(key: StoredKey): Promise<void> {
  publish(key);
  await set(KEY, key).catch((err: unknown) => console.warn('[meta-settings] the words could not be stored', err));
}

export async function forgetWords(): Promise<void> {
  publish(null);
  await del(KEY).catch(() => undefined); // no storage here: nothing was kept
}

const mine = (): StoredKey | null => (current && current.member === session.get().me?.id ? current : null);

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  void readOnce();
  return () => {
    listeners.delete(fn);
  };
}

export const useStoredWords = (): StoredKey | null => useSyncExternalStore(subscribe, mine, () => null);

let watching = false;

/** From now on, being signed out for any reason also forgets the words. */
export function forgetWordsWhenSignedOut(): void {
  if (watching) return;
  watching = true;
  const check = () => {
    if (session.get().status === 'signed-out') void forgetWords();
  };
  session.subscribe(check);
  check();
}
