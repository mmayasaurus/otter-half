// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tideToss } from './fixtures';
import type { MatchDoc } from './game';
import { useMyTurns, type OpenTurn } from './hooks';
import { createMatch, sealedId } from './logic';

const fake = vi.hoisted(() => ({ docs: new Map<string, { id: string; rev: number; data: unknown; locked?: boolean }[]>(), subs: new Map<string, Set<() => void>>() }));
vi.mock('@/core/sdk', () => ({
  db: {
    list: (coll: string) => fake.docs.get(coll) ?? [],
    load: async () => undefined,
    subscribe: (coll: string, cb: () => void) => {
      const set = fake.subs.get(coll) ?? new Set();
      fake.subs.set(coll, set.add(cb));
      return () => set.delete(cb);
    },
  },
  now: () => 0,
  useMe: () => ({ id: 'ana', name: 'Ana' }),
}));
vi.mock('./runtime', () => ({ engine: {} }));

function put(coll: string, id: string, data: unknown, locked = false): void {
  fake.docs.set(coll, [...(fake.docs.get(coll) ?? []), { id, rev: 1, data, locked }]);
  fake.subs.get(coll)?.forEach((cb) => cb());
}
const match = (updatedAt: number, patch: Partial<MatchDoc> = {}): MatchDoc => ({
  ...(createMatch(tideToss, { players: ['ana', 'bo'], config: {}, seed: 's', now: updatedAt, by: 'ana', aiLevel: null, seriesId: 'x' }) as MatchDoc),
  ...patch,
});

describe('useMyTurns', () => {
  let root: Root;
  let seen: OpenTurn[] = [];
  const Probe = ({ ids }: { ids: string[] }) => {
    seen = useMyTurns(ids);
    return null;
  };
  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    fake.docs.clear();
    fake.subs.clear();
    root = createRoot(document.createElement('div'));
  });
  afterEach(() => act(() => root.unmount()));

  it('lists my open turns of several games, longest waiting first, and follows changes', async () => {
    put('table-one.matches', 'm1', match(500, { game: 'table-one', turn: 0 }));
    put('table-one.matches', 'm2', match(100, { game: 'table-one', turn: 1 }));
    put('party-two.climb.matches', 'm3', match(200, { game: 'party-two.climb', turn: 'both' }));
    put('party-two.climb.matches', 'm4', match(50, { game: 'party-two.climb', turn: null, status: 'finished' }));
    // A fresh array on every render must not matter.
    await act(async () => root.render(<Probe ids={['table-one', 'party-two.climb']} />));
    expect(seen).toEqual([
      { gameId: 'party-two.climb', feature: 'party-two', matchId: 'm3', at: 200, link: '/f/party-two/climb/m/m3' },
      { gameId: 'table-one', feature: 'table-one', matchId: 'm1', at: 500, link: '/f/table-one/m/m1' },
    ]);
    // The partner's locked half changes nothing, mine ends my turn.
    await act(async () => put('party-two.climb.match-sealed', sealedId('m3', 0, 1), null, true));
    expect(seen).toHaveLength(2);
    await act(async () => put('party-two.climb.match-sealed', sealedId('m3', 0, 0), { match: 'm3' }));
    expect(seen.map((t) => t.matchId)).toEqual(['m1']);
  });
});
