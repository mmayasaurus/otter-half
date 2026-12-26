// Collections, typed hooks and the private `me` document. Imports no React component and no goods-kit code, so the
// home widget stays light.
import { useEffect, useMemo, useState } from 'react';
import { db, now, useCollection, useDoc, useMe } from '@/core/sdk';
import type { BatchOp, Doc, Json } from '@/core/sdk';
import { BATCH_MAX } from './limits';
import { isCall } from './logic/chirps';
import type { Meanings } from './logic/chirps';
import type { ChirpDoc, JarLineDoc, KeptDoc, MeDoc, MeaningDoc, OpenedDoc, ParcelDoc, PrefsDoc } from './types';

export const FEATURE = 'pet-pockets';
export const C = {
  chirps: 'pet-pockets.chirps',
  meanings: 'pet-pockets.meanings',
  parcels: 'pet-pockets.parcels',
  /** private to the receiver */
  opened: 'pet-pockets.opened',
  /** private to the holder */
  kept: 'pet-pockets.kept',
  jar: 'pet-pockets.jar',
  /** private, one document per member */
  me: 'pet-pockets.me',
  prefs: 'pet-pockets.prefs',
} as const;
export const LIVE = 'pet-pockets.live';

export const json = (data: unknown): Json => data as Json;

function useDocs<T>(coll: string, valid: (d: Partial<T>) => boolean): Doc<T>[] {
  const { docs } = useCollection<T>(coll);
  return useMemo(() => docs.filter((d) => d.data !== null && typeof d.data === 'object' && valid(d.data)), [docs]);
}
const isChirp = (d: Partial<ChirpDoc>): boolean => typeof d.to === 'string' && typeof d.at === 'number' && isCall(d.call);
const isParcel = (d: Partial<ParcelDoc>): boolean => typeof d.to === 'string' && typeof d.sentAt === 'number' && Array.isArray(d.slips) && d.slips.length > 0;
const isLine = (d: Partial<JarLineDoc>): boolean => typeof d.by === 'string' && typeof d.text === 'string';
const isKept = (d: Partial<KeptDoc>): boolean => typeof d.text === 'string' && typeof d.at === 'number';
const isOpened = (d: Partial<OpenedDoc>): boolean => typeof d.arrivedAt === 'number';
const isMeaning = (d: Partial<MeaningDoc>): boolean => typeof d.text === 'string';

export const useChirps = (): Doc<ChirpDoc>[] => useDocs<ChirpDoc>(C.chirps, isChirp);
export const useParcels = (): Doc<ParcelDoc>[] => useDocs<ParcelDoc>(C.parcels, isParcel);
export const useJarLines = (): Doc<JarLineDoc>[] => useDocs<JarLineDoc>(C.jar, isLine);
export const useKept = (): Doc<KeptDoc>[] => useDocs<KeptDoc>(C.kept, isKept);
export function useOpened(): ReadonlyMap<string, OpenedDoc> {
  const docs = useDocs<OpenedDoc>(C.opened, isOpened);
  return useMemo(() => new Map(docs.map((d) => [d.id, d.data])), [docs]);
}
export function useMeanings(): Meanings {
  const docs = useDocs<MeaningDoc>(C.meanings, isMeaning);
  return useMemo(() => new Map(docs.map((d) => [d.id, d.data])), [docs]);
}
export function useMeDoc(): { data: MeDoc | undefined; loading: boolean } {
  const { data, loading } = useDoc<MeDoc>(C.me, useMe().id);
  return { data, loading };
}
export const usePrefsOf = (memberId: string | undefined): PrefsDoc | undefined => useDoc<PrefsDoc>(C.prefs, memberId).data;

/** Creates my private document on first use; `private` counts only then. Never a `set`, which could wipe it. */
export async function mergeMe(meId: string, patch: { [K in keyof MeDoc]?: MeDoc[K] | null }): Promise<void> {
  await db.merge(C.me, meId, patch, { private: true });
}
/** My document, once its collection has really been read: a cached copy may not know what my other phone did. */
export async function readMe(meId: string): Promise<MeDoc | undefined> {
  await db.load(C.me);
  return db.get<MeDoc>(C.me, meId)?.data ?? undefined;
}

/** True once every collection has been asked for from the server (or, offline, read from the cache). */
export function useLoaded(colls: readonly string[]): boolean {
  const key = colls.join('|');
  const [loaded, setLoaded] = useState('');
  useEffect(() => {
    let alive = true;
    const done = (): void => { if (alive) setLoaded(key); };
    Promise.all(key.split('|').map((c) => db.load(c))).then(done, done);
    return () => { alive = false; };
  }, [key]);
  return loaded === key;
}

export async function deleteAll(coll: string, ids: readonly string[]): Promise<void> {
  for (let i = 0; i < ids.length; i += BATCH_MAX) {
    await db.batch(ids.slice(i, i + BATCH_MAX).map((id): BatchOp => ({ op: 'del', coll, id })));
  }
}

/** now(), re-read at `at` and whenever the page comes back into view. */
export function useNowUntil(at: number | null): number {
  const [time, setTime] = useState(now);
  useEffect(() => {
    const tick = (): void => setTime(now());
    const wait = at === null ? 0 : at - now();
    const timer = wait > 0 ? setTimeout(tick, Math.min(wait + 30, 2_000_000_000)) : undefined;
    const seen = (): void => { if (document.visibilityState === 'visible') tick(); };
    document.addEventListener('visibilitychange', seen);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', seen);
    };
  }, [at, time]);
  return time;
}
