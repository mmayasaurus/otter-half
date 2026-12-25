// The Sandbar's own memory (spec 5.3): what every probe last reported. Never persisted, never a cache of counts.
import type { BottleFeed, ModuleFeed, ModuleId, SandbarSnapshot, SessionRef, TurnRef } from '../model/types';

export interface SandbarStore {
  subscribe(cb: () => void): () => void;
  getSnapshot(): SandbarSnapshot;
  setSessions(moduleId: ModuleId, s: Pick<ModuleFeed, 'forMe' | 'toReveal' | 'canBank'>): void;
  setTurns(turns: Record<ModuleId, TurnRef[]>): void;
  setBottles(feed: BottleFeed): void;
  /** A game whose probe broke contributes nothing. */
  dropFeed(moduleId: ModuleId): void;
}

export const emptyFeed = (moduleId: ModuleId): ModuleFeed => ({ moduleId, forMe: [], toReveal: [], turns: [], canBank: false });

const sessionKey = (s: SessionRef) => `${s.id}|${s.createdAt}|${s.quiet}|${s.status ?? ''}`;
const turnKey = (t: TurnRef) => `${t.id}|${t.at}|${t.link}`;
const same = <T,>(a: readonly T[], b: readonly T[], key: (x: T) => string) =>
  a.length === b.length && a.every((x, i) => key(x) === key(b[i]!));

/** Listeners hear only real changes, so a probe that reports the same thing again cannot start a loop. */
export function createSandbarStore(initial: SandbarSnapshot = { feeds: {}, bottles: {} }): SandbarStore {
  let snap = initial;
  const listeners = new Set<() => void>();
  const put = (next: SandbarSnapshot) => {
    snap = next;
    for (const cb of [...listeners]) cb();
  };
  return {
    subscribe(cb) {
      listeners.add(cb);
      return () => { listeners.delete(cb); };
    },
    getSnapshot: () => snap,
    setSessions(moduleId, s) {
      const had = snap.feeds[moduleId];
      if (had && had.canBank === s.canBank && same(had.forMe, s.forMe, sessionKey) && same(had.toReveal, s.toReveal, sessionKey)) return;
      put({ ...snap, feeds: { ...snap.feeds, [moduleId]: { ...(had ?? emptyFeed(moduleId)), ...s } } });
    },
    setTurns(turns) {
      const ids = new Set([...Object.keys(snap.feeds), ...Object.keys(turns)]);
      let feeds: SandbarSnapshot['feeds'] | null = null;
      for (const id of ids) {
        const had = snap.feeds[id];
        const next = turns[id] ?? [];
        if (same(had?.turns ?? [], next, turnKey)) continue;
        feeds ??= { ...snap.feeds };
        feeds[id] = { ...(had ?? emptyFeed(id)), turns: next };
      }
      if (feeds) put({ ...snap, feeds });
    },
    setBottles(feed) {
      const had = snap.bottles[feed.deckId];
      if (had && had.mineWaiting === feed.mineWaiting && had.mineFound === feed.mineFound && had.partnerWaiting === feed.partnerWaiting) return;
      put({ ...snap, bottles: { ...snap.bottles, [feed.deckId]: feed } });
    },
    dropFeed(moduleId) {
      if (!snap.feeds[moduleId]) return;
      const feeds = { ...snap.feeds };
      delete feeds[moduleId];
      put({ ...snap, feeds });
    },
  };
}
