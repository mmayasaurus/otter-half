// Two phones, one server: whatever they do at the same time, a glyph counts once and pays each of us once (spec 4.8).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toConfig } from '../logic/compose';
import type { GlyphRound, Tallies } from '../logic/types';

type Row = { rev: number; data: unknown };
const server = vi.hoisted(() => ({ docs: new Map<string, { rev: number; data: unknown }>(), finish: vi.fn(async () => ({ shells: 8, pearls: 0 })) }));

vi.mock('@/core/sdk', async (original) => {
  class ConflictError extends Error {}
  class OfflineError extends Error {}
  const cache = new Map<string, Row>();
  const pull = (): void => {
    cache.clear();
    for (const [k, v] of server.docs) cache.set(k, v);
  };
  const tick = (): Promise<void> => new Promise((done) => setTimeout(done, 1));
  const db = {
    load: async () => { await tick(); pull(); },
    get: (coll: string, id: string) => {
      const row = cache.get(`${coll}/${id}`);
      return row && { id, ...row };
    },
    list: (coll: string) => [...cache].filter(([k]) => k.startsWith(`${coll}/`)).map(([k, v]) => ({ id: k.slice(coll.length + 1), ...v })),
    batch: async (ops: { op: string; coll: string; id: string; data?: unknown; opts?: { ifRev?: number } }[]) => {
      await tick();
      const stale = ops.some((o) => o.opts?.ifRev !== undefined && (server.docs.get(`${o.coll}/${o.id}`)?.rev ?? 0) !== o.opts.ifRev);
      if (stale) {
        setTimeout(pull, 5); // the refusal arrives before the other phone's documents do
        throw new ConflictError('conflict');
      }
      for (const o of ops) {
        const key = `${o.coll}/${o.id}`;
        if (o.op === 'del') server.docs.delete(key);
        else server.docs.set(key, { rev: (server.docs.get(key)?.rev ?? 0) + 1, data: o.data });
      }
      pull();
    },
    merge: async (coll: string, id: string, patch: Record<string, Record<string, unknown>>) => {
      const key = `${coll}/${id}`;
      const old = server.docs.get(key)!;
      const data = { ...(old.data as Record<string, Record<string, unknown>>) };
      for (const [k, v] of Object.entries(patch)) data[k] = { ...data[k], ...v };
      server.docs.set(key, { rev: old.rev + 1, data });
      pull();
    },
  };
  return { ...(await original<typeof import('@/core/sdk')>()), db, now: () => Date.UTC(2026, 4, 5, 12), ConflictError, OfflineError };
});
vi.mock('@/core/services', async (original) => ({ ...(await original<typeof import('@/core/services')>()), day: { today: () => '2026-05-05' } }));
vi.mock('@/kits/party-play-kit', async (original) => ({
  ...(await original<typeof import('@/kits/party-play-kit')>()),
  finishPlay: server.finish, giveStamp: vi.fn(), removeStamp: vi.fn(), heartKeepsake: vi.fn(), saveKeepsake: vi.fn(),
}));
vi.mock('./rounds', async () => {
  const { db } = await import('@/core/sdk');
  const all = () => db.list('party-emoji.matches').map((d) => d.data as GlyphRound);
  return {
    loadRounds: async () => { await db.load('party-emoji.matches'); return all(); },
    countable: (rounds: GlyphRound[]) => rounds.filter((r) => r.state.outcome !== 'dropped').sort((x, y) => x.finishedAt! - y.finishedAt!),
  };
});

const T = Date.UTC(2026, 4, 5, 10);
function finished(id: string, minute: number, outcome: 'solved' | 'missed' | 'dropped', points = 1): void {
  const config = toConfig({ rid: id, glyph: ['🦦', '🌊', '🏠'], spares: [], pick: { text: 'otter at home', tier: 1, cat: 'us', src: 'own' } });
  const round: GlyphRound = {
    id, makerId: 'mia', guesserId: 'leo', iMade: true, status: 'finished', finishedAt: T + minute * 60_000, startedAt: T, updatedAt: T, moveCount: 1, pending: false,
    config, state: { ...config, guesses: [{ t: 'otter home', at: T }], spares: [], outcome, points },
  };
  server.docs.set(`party-emoji.matches/${id}`, { rev: 1, data: round });
}
const tallies = (): Tallies => server.docs.get('party-emoji.tallies/raft')?.data as Tallies;
const entries = (): string[] => [...server.docs.keys()].filter((k) => k.includes('.shelf.'));
async function phone(): Promise<typeof import('./shelf')> {
  vi.resetModules();
  return import('./shelf');
}

beforeEach(() => {
  server.docs.clear();
  server.finish.mockClear();
});

describe('settling', () => {
  it('counts each glyph once although both phones settle at the same time', async () => {
    finished('g1', 1, 'solved');
    finished('g2', 2, 'solved', 2);
    finished('g3', 3, 'missed', 0);
    finished('g4', 4, 'dropped', 0);
    const [mia, leo] = [await phone(), await phone()];
    await Promise.all([mia.settlePending('mia'), leo.settlePending('leo'), mia.settlePending('mia')]);
    expect(tallies()).toMatchObject({ rounds: 3, solved: 2, points: 3, run: 0, best: 2 });
    expect(entries()).toHaveLength(3);
    await leo.settlePending('leo');
    expect(tallies().rounds).toBe(3);
  });

  it('does not count a glyph again after it was removed together with its match', async () => {
    finished('g1', 1, 'solved');
    const mia = await phone();
    await mia.settlePending('mia');
    server.docs.delete(entries()[0]!);
    server.docs.delete('party-emoji.matches/g1');
    await mia.settlePending('mia');
    expect(tallies().rounds).toBe(1);
    expect(entries()).toHaveLength(0);
  });
});

describe('finishForMe', () => {
  it('pays each partner once per glyph, and nothing after four solved ones in a day', async () => {
    for (let i = 1; i <= 5; i++) finished(`g${i}`, i, 'solved');
    const mia = await phone();
    await mia.settlePending('mia');
    const rows = mia.rowsNow('2026-05').sort((a, b) => a.at - b.at);
    await Promise.all(rows.flatMap((r) => [mia.finishForMe(r, 'mia'), mia.finishForMe(r, 'mia')]));
    for (const r of rows) await mia.finishForMe(r, 'mia');
    const calls = server.finish.mock.calls as unknown as [{ id: string }, { tier: string; outcome: { best: boolean; stars: number }; feed: { text: string } | null }][];
    expect(calls.map(([p]) => p.id)).toEqual(['g1', 'g2', 'g3', 'g4', 'g5']);
    expect(calls.map(([, o]) => o.tier)).toEqual(['quick', 'quick', 'quick', 'quick', 'none']);
    expect(calls.map(([, o]) => o.outcome.best)).toEqual([false, false, true, true, true]);
    expect(calls.every(([, o]) => o.outcome.stars < 3)).toBe(true);
    expect(calls.map(([, o]) => o.feed?.text ?? null)).toEqual([null, null, null, null, 'reached a run of 5 in Otterglyphs']);
    expect(JSON.stringify(calls)).not.toContain('otter at home');
  });

  it('puts an old one away without a payout or a word', async () => {
    finished('g1', 1, 'solved');
    const leo = await phone();
    await leo.settlePending('leo');
    await leo.finishForMe(leo.rowsNow('2026-05')[0]!, 'leo', true);
    expect(server.finish.mock.calls).toHaveLength(1);
    expect((server.finish.mock.calls as unknown as [unknown, { tier: string; feed: unknown }][])[0]![1]).toMatchObject({ tier: 'none', feed: null });
    expect(leo.rowsNow('2026-05')[0]!.seen?.leo).toBeGreaterThan(0);
  });
});
