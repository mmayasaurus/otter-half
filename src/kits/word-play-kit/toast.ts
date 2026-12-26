// The word-toast store: one toast at a time for the whole app, rendered by whichever WordToastHost is mounted.
import { useMemo, useSyncExternalStore } from 'react';
import { session } from '@/core/sdk';
import { toast as platformToast } from '@/core/ui';
import type { Word } from '@/kits/word-kit';
import { defaultToastText } from './copy';
import { wordFx } from './fx';
import type { ToastKind } from './types';

export interface WordToast {
  id: number;
  /** 'vouch' is internal: verdicts and ask confirmations */
  kind: ToastKind | 'vouch';
  text: string;
  /** the caller gave no text: the host may say it better, knowing the word's history */
  auto?: boolean;
  word?: Word;
  moduleId?: string;
  at: number;
}

const DURATION: Readonly<Record<WordToast['kind'], number>> = {
  nice: 1000,
  repeat: 1200,
  short: 1200,
  rule: 1600,
  unknown: 1600,
  'deep-find': 2400,
  vouch: 3200,
};
const WITH_BUTTON_MS = 3500;
const DEEP_FIND_HOLD_MS = 1200;

/** An unknown word may come with an explanation ("You can ask again in 5 days"), which takes longer to read. */
const LONG_TEXT = 40;
const LONG_TEXT_MS = 3200;

export function toastDuration(kind: WordToast['kind'], hasButton: boolean, text = ''): number {
  if (hasButton) return WITH_BUTTON_MS;
  return kind === 'unknown' && text.length > LONG_TEXT ? LONG_TEXT_MS : DURATION[kind];
}

/** A fresh deep find is not elbowed aside by small talk. */
export function mayReplace(current: Pick<WordToast, 'kind' | 'at'> | null, next: WordToast['kind'], atMs: number): boolean {
  if (current?.kind !== 'deep-find' || atMs - current.at >= DEEP_FIND_HOLD_MS) return true;
  return next !== 'nice' && next !== 'repeat' && next !== 'short';
}

let nextId = 1;
let current: WordToast | null = null;
let waiting: WordToast[] = [];
let hosts = 0;
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((fn) => fn());
}

/** Device-local display timing only, never game state. */
const clock = () => performance.now();

function show(item: Omit<WordToast, 'id' | 'at'>): void {
  if (hosts === 0) {
    platformToast(item.text);
    return;
  }
  const at = clock();
  if (!mayReplace(current, item.kind, at)) return;
  current = { ...item, id: nextId++, at };
  emit();
}

export const toastStore = {
  get: (): WordToast | null => current,
  subscribe(fn: () => void): () => void {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  show,
  /** Shows now, or right after the toast that is up. For news the player did not just cause. */
  showNext(item: Omit<WordToast, 'id' | 'at'>): void {
    if (current && hosts > 0) waiting.push({ ...item, id: nextId++, at: 0 });
    else show(item);
  },
  /** Clears the current toast (only if it is still `id`, when given) and brings on the next one waiting. */
  clear(id?: number): void {
    if (!current || (id !== undefined && current.id !== id)) return;
    const next = waiting.shift();
    current = next ? { ...next, at: clock() } : null;
    emit();
  },
  addHost(): () => void {
    hosts++;
    return () => {
      hosts--;
      if (hosts > 0) return;
      current = null;
      waiting = [];
      emit();
    };
  },
};

export function useCurrentToast(): WordToast | null {
  return useSyncExternalStore(toastStore.subscribe, toastStore.get, toastStore.get);
}

const SOUND: Readonly<Record<ToastKind, () => void>> = {
  unknown: () => wordFx.reject('unknown'),
  repeat: () => wordFx.reject('repeat'),
  short: () => wordFx.reject('short'),
  rule: () => wordFx.reject('rule'),
  'deep-find': () => wordFx.deepFind(),
  nice: () => undefined,
};

export function say(
  kind: ToastKind,
  text?: string,
  opts?: { word?: Word; moduleId?: string; silent?: boolean },
): void {
  if (!opts?.silent) SOUND[kind]();
  const word = opts?.word;
  const canAsk = Boolean(word && opts?.moduleId && session.get().partner);
  show({ kind, text: text ?? defaultToastText(kind, word ?? null, canAsk), auto: text === undefined, word, moduleId: opts?.moduleId });
}

export interface WordToastApi {
  say(kind: ToastKind, text?: string, opts?: { word?: Word; moduleId?: string; silent?: boolean }): void;
  clear(): void;
}

/** Works anywhere. Without a mounted WordToastHost the text goes to the platform toast instead. */
export function useWordToast(): WordToastApi {
  return useMemo(() => ({ say, clear: () => toastStore.clear() }), []);
}
