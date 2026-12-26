// Unfinished writing. It stays on this device and is never synced (spec 3.4).
import { del, delMany, entries, get, set } from 'idb-keyval';
import { useCallback, useEffect, useRef, useState } from 'react';
import { now } from '@/core/sdk';

const PREFIX = 'pet-journal.draft.';
export const DRAFT_TTL_MS = 30 * 86_400_000;
const SAVE_AFTER_MS = 400;

interface Stored<T = unknown> { at: number; value: T }
const keyOf = (me: string, composer: string): string => `${PREFIX}${me}.${composer}`;
/** Without storage on this device a draft simply does not survive a reload. */
const orNothing = <T,>(work: Promise<T>): Promise<T | undefined> => work.catch(() => undefined);

export interface DraftInfo { composer: string; at: number }
/** Which screen continues a draft. */
export function draftPath(composer: string): string {
  if (composer === 'free' || composer === 'one') return `/${composer}`;
  if (composer === 'tides') return '/tides/write';
  if (composer.startsWith('edit.')) return `/page/${composer.slice(5)}/edit`;
  return `/write/${composer}`;
}

/** My newest draft, after letting go of those older than thirty days. */
export async function newestDraft(me: string): Promise<DraftInfo | null> {
  const all = ((await orNothing(entries<string, Stored>())) ?? []).filter(([k]) => typeof k === 'string' && k.startsWith(PREFIX));
  const old = all.filter(([, s]) => !s || now() - s.at > DRAFT_TTL_MS).map(([k]) => k);
  if (old.length) await orNothing(delMany(old));
  const mine = all
    .filter(([k]) => k.startsWith(`${PREFIX}${me}.`) && !old.includes(k))
    .map(([k, s]) => ({ composer: k.slice(PREFIX.length + me.length + 1), at: s.at }))
    .sort((a, b) => b.at - a.at);
  return mine[0] ?? null;
}
export const dropDraft = async (me: string, composer: string): Promise<void> => void (await orNothing(del(keyOf(me, composer))));
export async function dropAllDrafts(me: string): Promise<void> {
  const all = (await orNothing(entries<string, Stored>())) ?? [];
  await orNothing(delMany(all.map(([k]) => k).filter((k) => typeof k === 'string' && k.startsWith(`${PREFIX}${me}.`))));
}

/** Text on its way from one question to another: handed over in memory, so it arrives even without storage. */
const handed = new Map<string, unknown>();
export function handOver(me: string, from: string, to: string, value: unknown): void {
  handed.set(keyOf(me, to), value);
  void dropDraft(me, from);
}

export interface DraftBox<T> {
  value: T;
  set(next: T | ((cur: T) => T)): void;
  /** false until the stored draft has been read; the fields wait those few milliseconds */
  ready: boolean;
  /** Saved for good: forget the draft, and do not write it again on the way out. */
  done(): void;
}
/** A value that is written to this device 400 ms after the last change, and at once when the screen goes away. */
export function useDraft<T>(me: string, composer: string, initial: T, worthKeeping: (value: T) => boolean): DraftBox<T> {
  const key = keyOf(me, composer);
  const [value, setValue] = useState<T>(() => (handed.has(key) ? handed.get(key) as T : initial));
  const [ready, setReady] = useState(() => handed.has(key));
  const latest = useRef({ value, dirty: ready, closed: false, worthKeeping });
  useEffect(() => {
    latest.current.worthKeeping = worthKeeping;
  });

  const flush = useCallback(() => {
    const s = latest.current;
    if (!s.dirty || s.closed) return;
    s.dirty = false;
    handed.delete(key);
    void orNothing(s.worthKeeping(s.value) ? set(key, { at: now(), value: s.value } satisfies Stored<T>) : del(key));
  }, [key]);

  useEffect(() => {
    let alive = true;
    void orNothing(get<Stored<T>>(key)).then((stored) => {
      if (!alive) return;
      if (stored && now() - stored.at <= DRAFT_TTL_MS && !latest.current.dirty) {
        latest.current.value = stored.value;
        setValue(stored.value);
      }
      setReady(true);
    });
    const hide = (): void => flush();
    window.addEventListener('pagehide', hide);
    document.addEventListener('visibilitychange', hide);
    return () => {
      alive = false;
      window.removeEventListener('pagehide', hide);
      document.removeEventListener('visibilitychange', hide);
      flush();
    };
  }, [key, flush]);

  useEffect(() => {
    if (!latest.current.dirty) return undefined;
    const timer = setTimeout(flush, SAVE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [value, flush]);

  const change = useCallback((next: T | ((cur: T) => T)) => {
    const s = latest.current;
    s.value = typeof next === 'function' ? (next as (cur: T) => T)(s.value) : next;
    s.dirty = true;
    setValue(s.value);
  }, []);
  const done = useCallback(() => {
    latest.current.closed = true;
    handed.delete(key);
    void orNothing(del(key));
  }, [key]);
  return { value, set: change, ready, done };
}
