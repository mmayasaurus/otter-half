// The store's React side (spec 5.3). One headless probe per game and per bottle slot, each behind its own error
// boundary: no hook is ever called in a loop, and one half-built game cannot take the hub down.
import { Component, createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { PARTY_CATALOG, useAvailableGames, useModuleSessions, type PartySession } from '@/kits/party-play-kit';
import { buildStack, moduleBadge, type Stack } from '../model/stack';
import type { ModuleId, SandbarSnapshot, SessionRef } from '../model/types';
import { createSandbarStore, type SandbarStore } from './core';
import { useTurnRefs } from './turns';

const StoreContext = createContext<SandbarStore | null>(null);

export function useSandbarStore(): SandbarStore {
  const store = useContext(StoreContext);
  if (!store) throw new Error('Sandbar hooks need a SandbarStoreProvider');
  return store;
}
export function useSnapshot(): SandbarSnapshot {
  const store = useSandbarStore();
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}

// ---- probes -----------------------------------------------------------------------------------------------

export class ProbeBoundary extends Component<{ what: string; onBroken?: () => void; children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch(error: unknown) {
    console.warn(`[party-sandbar] ${this.props.what} is unavailable for now`, error);
    this.props.onBroken?.();
  }
  render() { return this.state.broken ? null : this.props.children; }
}

const refOf = (s: PartySession): SessionRef => ({ id: s.id, createdAt: s.createdAt, quiet: s.quiet === true, status: s.status });

function SessionProbe({ moduleId }: { moduleId: ModuleId }) {
  const store = useSandbarStore();
  const { forMe, toReveal, canBank } = useModuleSessions(moduleId);
  useEffect(() => {
    store.setSessions(moduleId, { forMe: forMe.map(refOf), toReveal: toReveal.map(refOf), canBank });
  }, [store, moduleId, forMe, toReveal, canBank]);
  return null;
}

function TurnsProbe() {
  const store = useSandbarStore();
  const { feeds } = useSnapshot();
  const ids = useMemo(() => Object.fromEntries(
    Object.values(feeds).map((f) => [f.moduleId, [...f.forMe, ...f.toReveal].map((s) => s.id)])), [feeds]);
  const turns = useTurnRefs(ids);
  useEffect(() => { store.setTurns(turns); }, [store, turns]);
  return null;
}

export function SandbarStoreProvider({ store: given, probes, children }: {
  /** Tests hand in a filled store; it is then left alone (no probes). */
  store?: SandbarStore;
  /** More probes: the Sandbar itself adds `BottleProbes`, the home card leaves deck-kit alone. */
  probes?: ReactNode;
  children: ReactNode;
}) {
  const [store] = useState(() => given ?? createSandbarStore());
  return (
    <StoreContext value={store}>
      {!given && (
        <>
          {PARTY_CATALOG.map((g) => (
            <ProbeBoundary key={g.id} what={g.id} onBroken={() => store.dropFeed(g.id)}><SessionProbe moduleId={g.id} /></ProbeBoundary>
          ))}
          <ProbeBoundary what="turns" onBroken={() => store.setTurns({})}><TurnsProbe /></ProbeBoundary>
          {probes}
        </>
      )}
      {children}
    </StoreContext>
  );
}

// ---- what screens read -----------------------------------------------------------------------------------

export function useStack(): Stack {
  const { feeds } = useSnapshot();
  const games = useAvailableGames();
  return useMemo(() => buildStack(Object.values(feeds), games), [feeds, games]);
}

/** Non-quiet items waiting in one game. */
export function useModuleBadge(moduleId: ModuleId): number {
  return moduleBadge(useStack(), moduleId);
}

export function useCanBank(): (moduleId: ModuleId) => boolean {
  const { feeds } = useSnapshot();
  return useCallback((id: ModuleId) => feeds[id]?.canBank === true, [feeds]);
}
