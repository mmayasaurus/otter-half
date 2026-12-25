// Two phones, one server: whatever they do at the same time, a round counts once and pays each of us once.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RoundView, Tallies } from '../logic/types';
import { veil } from '../logic/veil';

type Row = { rev: number; data: unknown };
const server = vi.hoisted(() => ({ docs: new Map<string, { rev: number; data: unknown }>(), finish: vi.fn(async () => ({ shells: 8, pearls: 0 })) }));

vi.mock('@/core/sdk', () => {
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
  return { db, now: () => Date.UTC(2026, 4, 5, 12), ConflictError, OfflineError };
});
vi.mock('@/core/services', () => ({ day: { today: () => '2026-05-05' } }));
vi.mock('@/kits/party-play-kit', () => ({ finishPlay: server.finish }));
vi.mock('./sets', () => ({ setsNow: () => [] }));
vi.mock('./draft', () => ({ readDraft: async () => undefined, deleteDraft: async () => undefined }));
vi.mock('./gallery', async () => {
  const { db } = await import('@/core/sdk');
  const { galleryColl } = await import('../logic/views');
  const rows = (month: string) => db.list(galleryColl(month)).map((d) => ({ ...(d.data as object), id: d.id, month }));
  return { thumbOf: () => undefined, rowsNow: rows, entryNow: (month: string, id: string) => rows(month).find((r) => r.id === id) };
});
vi.mock('./rounds', async () => {
  const { db } = await import('@/core/sdk');
  const all = () => db.list('party-doodle.matches').map((d) => d.data as RoundView);
  return { roundsNow: all, loadRounds: async () => { await db.load('party-doodle.matches'); return all(); }, forgetRound: vi.fn(), playRound: vi.fn() };
});

const T = Date.UTC(2026, 4, 5, 10);
function finished(id: string, minute: number, outcome: 'solved' | 'missed' | 'dropped', points = 1): void {
  const round: Partial<RoundView> = {
    id, drawerId: 'mia', guesserId: 'leo', iDraw: true, status: 'finished', finishedAt: T + minute * 60_000, startedAt: T, updatedAt: T,
    config: { v: 1, rid: id, kind: 'clue', pace: 'async', tier: 1, a: veil('otter', id), alts: veil('', id), source: 'pack', clue: ['wet', 'dog'] },
    state: { v: 1, k: id, a: veil('otter', id), alts: veil('', id), tier: 1, maxHints: 2, guesses: [], hints: [], outcome, points },
  };
  server.docs.set(`party-doodle.matches/${id}`, { rev: 1, data: round });
}
const tallies = (): Tallies => server.docs.get('party-doodle.tallies/raft')?.data as Tallies;
const entries = (): string[] => [...server.docs.keys()].filter((k) => k.includes('gallery'));
async function phone(): Promise<typeof import('./settle')> {
  vi.resetModules();
  return import('./settle');
}

beforeEach(() => {
  server.docs.clear();
  server.finish.mockClear();
});

describe('settling', () => {
  it('counts each round once although both phones settle at the same time', async () => {
    finished('r1', 1, 'solved');
    finished('r2', 2, 'solved', 2);
    finished('r3', 3, 'missed', 0);
    finished('r4', 4, 'dropped', 0);
    const [mia, leo] = [await phone(), await phone()];
    await Promise.all([mia.settlePending('mia'), leo.settlePending('leo'), mia.settlePending('mia')]);
    expect(tallies()).toMatchObject({ rounds: 3, solved: 2, points: 3, run: 0, best: 2 });
    expect(entries()).toHaveLength(3);
    await leo.settlePending('leo');
    expect(tallies().rounds).toBe(3);
  });

  it('does not count a doodle again after it was removed together with its round', async () => {
    finished('r1', 1, 'solved');
    const mia = await phone();
    await mia.settlePending('mia');
    server.docs.delete(entries()[0]!);
    server.docs.delete('party-doodle.matches/r1');
    await mia.settlePending('mia');
    expect(tallies().rounds).toBe(1);
    expect(entries()).toHaveLength(0);
  });
});

describe('finishForMe', () => {
  it('pays each partner once per round, and nothing after four solved rounds in a day', async () => {
    for (let i = 1; i <= 5; i++) finished(`r${i}`, i, 'solved');
    const mia = await phone();
    await mia.settlePending('mia');
    const { rowsNow } = await import('./gallery');
    const rows = rowsNow('2026-05').sort((a, b) => a.at - b.at);
    await Promise.all(rows.flatMap((r) => [mia.finishForMe(r, 'mia'), mia.finishForMe(r, 'mia')]));
    for (const r of rows) await mia.finishForMe(r, 'mia');
    const calls = server.finish.mock.calls as unknown as [{ id: string }, { tier: string; outcome: { best: boolean }; feed: unknown }][];
    expect(calls.map(([p]) => p.id)).toEqual(['r1', 'r2', 'r3', 'r4', 'r5']);
    expect(calls.map(([, o]) => o.tier)).toEqual(['quick', 'quick', 'quick', 'quick', 'none']);
    expect(calls.map(([, o]) => o.outcome.best)).toEqual([false, false, true, true, true]);
    expect(JSON.stringify(calls)).not.toContain('otter');
  });
});
