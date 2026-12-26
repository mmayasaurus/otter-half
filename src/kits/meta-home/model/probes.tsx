// Hooks that belong to others, each run in its own tiny component (spec 11.3): a list of hooks cannot be called in
// a loop inside one component, and one that throws must take away only its own line.
import { Component, memo, useEffect } from 'react';
import type { ReactNode } from 'react';
import type { TodayItem } from '@/core/registry';
import type { Feature } from '../port';
import { createStore } from '../store';
import type { HomeCard } from '../types';

export type TodayEntryOf = { featureId: string; item: TodayItem };
const EMPTY_TODAY: ReadonlyMap<string, TodayItem> = new Map();
const EMPTY_CARDS: ReadonlyMap<number, HomeCard> = new Map();
export const todayProbes = createStore(EMPTY_TODAY);
export const systemCardProbes = createStore(EMPTY_CARDS);

function put<K, V>(store: { set(fn: (m: ReadonlyMap<K, V>) => ReadonlyMap<K, V>): void }, key: K, value: V | null): void {
  store.set((m) => {
    if (value === null && !m.has(key)) return m;
    if (value !== null && Object.is(m.get(key), value)) return m;
    const next = new Map(m);
    if (value === null) next.delete(key);
    else next.set(key, value);
    return next;
  });
}

/** Drops a probe or a card that throws, and says so in the console. */
export class Isolate extends Component<{ label: string; onFail?(): void; fallback?: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  componentDidCatch(error: unknown): void {
    console.error(`[meta-home] ${this.props.label} failed and was left out`, error);
    this.props.onFail?.();
  }
  render(): ReactNode {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children;
  }
}

/** Runs someone else's render function in a component of its own: only then can an `Isolate` around it catch it. */
export function Render({ of }: { of(): ReactNode }): ReactNode {
  return of();
}

const TodayProbe = memo(function TodayProbe({ feature }: { feature: Feature }) {
  const item = feature.todayItem?.() ?? null;
  const { id, label, icon, state, link, order } = item ?? {};
  const present = item !== null;
  // compared field by field: a hook that builds a new object every render must not thrash the store
  useEffect(() => {
    put(todayProbes, feature.id, present ? ({ id, label, icon, state, link, order } as TodayItem) : null);
  }, [feature.id, present, id, label, icon, state, link, order]);
  useEffect(() => () => put(todayProbes, feature.id, null), [feature.id]);
  return null;
});

/** Runs every manifest's `todayItem` hook. */
export const TodayProbes = memo(function TodayProbes({ features }: { features: readonly Feature[] }) {
  return features
    .filter((f) => typeof f.todayItem === 'function' && f.status !== 'hidden')
    .map((f) => (
      <Isolate key={f.id} label={`today item of ${f.id}`} onFail={() => put(todayProbes, f.id, null)}>
        <TodayProbe feature={f} />
      </Isolate>
    ));
});

const latest = new Map<number, HomeCard>();
function SystemCardProbe({ index, useCard }: { index: number; useCard: () => HomeCard | null }) {
  const card = useCard();
  if (card) latest.set(index, card);
  else latest.delete(index);
  const { id, priority, dismissible } = card ?? {};
  const present = card !== null;
  useEffect(() => {
    put(
      systemCardProbes,
      index,
      present
        ? ({ id, priority, dismissible, render: () => latest.get(index)?.render() ?? <></> } as HomeCard)
        : null,
    );
  }, [index, present, id, priority, dismissible]);
  useEffect(() => () => put(systemCardProbes, index, null), [index]);
  return null;
}

/** Runs every card hook of `configureHome({ systemCards })`. The list is static, so an index is a stable key. */
export const SystemCardProbes = memo(function SystemCardProbes({ hooks }: { hooks: readonly (() => HomeCard | null)[] }) {
  return hooks.map((useCard, index) => (
    <Isolate key={index} label={`system card ${index}`} onFail={() => put(systemCardProbes, index, null)}>
      <SystemCardProbe index={index} useCard={useCard} />
    </Isolate>
  ));
});
