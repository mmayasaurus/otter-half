import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Doc } from '@/core/sdk';
import type { TideSet } from './types';

const h = vi.hoisted(() => ({
  docs: [] as unknown[], partner: { id: 'm_b', name: 'Bee' } as { id: string; name: string } | null,
  reveal: vi.fn(), grant: vi.fn(), post: vi.fn(), partnerNote: vi.fn(),
}));
vi.mock('@/core/sdk', () => {
  class OfflineError extends Error {}
  class ApiError extends Error { constructor(readonly code: string) { super(code); } }
  return {
    OfflineError, ApiError,
    db: { load: async () => undefined, list: () => h.docs, get: () => undefined, reveal: h.reveal },
    session: { get: () => ({ me: { id: 'm_a', name: 'Ay' }, partner: h.partner }) },
  };
});
vi.mock('@/core/services', () => ({ rewards: { grant: h.grant }, activity: { post: h.post }, notify: { partner: h.partnerNote } }));
vi.mock('@/core/nav', () => ({ link: (id: string, sub: string) => `/f/${id}${sub}` }));

const { OfflineError } = await import('@/core/sdk');
const { SEAL_MS } = await import('./logic/rounds');
const AT = 1_000_000;
const doc = (id: string, over: Partial<Doc<TideSet>> = {}): Doc<TideSet> => {
  const [round, by] = id.split('.');
  return {
    coll: 'pet-journal.rounds', id, rev: 1, createdAt: AT, createdBy: by, updatedAt: AT, updatedBy: by, private: false, locked: false, pending: false,
    data: { v: 1, by, round, day: '2026-12-25', at: AT, mode: 'sealed', things: [{ text: 'a secret soup' }, { text: '' }, { text: 'c' }] }, ...over,
  };
};
const sealedMine = (round = '2026-W52') => doc(`${round}.m_a`, { private: true });
const lockedTheirs = (round = '2026-W52') => doc(`${round}.m_b`, { private: true, locked: true, data: null as unknown as TideSet });

let settleRounds: typeof import('./settle').settleRounds;
let setPaidRound: ReturnType<typeof vi.fn<(r: string) => Promise<void>>>;
const run = (now: number, paidRound = '') => settleRounds({ now, paidRound, setPaidRound });
beforeEach(async () => {
  vi.resetModules(); // the module remembers what this phone has paid
  vi.clearAllMocks();
  ({ settleRounds } = await import('./settle'));
  h.partner = { id: 'm_b', name: 'Bee' };
  h.reveal.mockImplementation(async (_c: string, id: string) => {
    h.docs = (h.docs as Doc[]).map((d) => (d.id === id ? { ...d, private: false } : d));
  });
  h.grant.mockResolvedValue({ duplicate: false });
  setPaidRound = vi.fn(async () => undefined);
});

describe('settleRounds', () => {
  it('opens my set after exactly a day, says so without a word of it, and pays nothing', async () => {
    h.docs = [sealedMine()];
    await run(AT + SEAL_MS - 1);
    expect(h.reveal).not.toHaveBeenCalled();
    await run(AT + SEAL_MS);
    expect(h.reveal).toHaveBeenCalledExactlyOnceWith('pet-journal.rounds', '2026-W52.m_a');
    expect(h.partnerNote).toHaveBeenCalledExactlyOnceWith({
      feature: 'pet-journal', kind: 'gift', title: 'Ay’s three good tides are ready to read', link: '/f/pet-journal/tides/2026-W52', key: 'pet-journal:tides:2026-W52',
    });
    expect(h.grant).not.toHaveBeenCalled();
    await run(AT + SEAL_MS * 2);
    expect(h.reveal).toHaveBeenCalledTimes(1);
  });
  it('does not open early next to a set that is still sealed', async () => {
    h.docs = [sealedMine(), lockedTheirs()];
    await run(AT + 5);
    expect(h.reveal).not.toHaveBeenCalled();
  });
  it('repairs the pair when theirs is open already, and pays one Pearl once', async () => {
    h.docs = [sealedMine(), doc('2026-W52.m_b')];
    await Promise.all([run(AT + 5), run(AT + 5)]);
    expect(h.reveal).toHaveBeenCalledTimes(1);
    expect(h.partnerNote).not.toHaveBeenCalled();
    expect(h.grant).toHaveBeenCalledTimes(1);
    expect(h.grant).toHaveBeenCalledWith({ feature: 'pet-journal', reason: 'Three Good Tides', pearls: 1, key: 'pet-journal:tides:2026-W52', quiet: true });
    expect(setPaidRound).toHaveBeenCalledWith('2026-W52');
    expect(JSON.stringify([...h.post.mock.calls, ...h.grant.mock.calls])).not.toContain('soup');
  });
  it('pays the two newest rounds that are newer than the last one paid', async () => {
    h.docs = ['2026-W50', '2026-W51', '2026-W52'].flatMap((r) => [doc(`${r}.m_a`), doc(`${r}.m_b`)]);
    await run(AT);
    expect(h.grant.mock.calls.map(([g]) => (g as { key: string }).key)).toEqual(['pet-journal:tides:2026-W51', 'pet-journal:tides:2026-W52']);
    await run(AT, '2026-W52');
    expect(h.grant).toHaveBeenCalledTimes(2);
  });
  it('remembers whether the Pearl came to this phone', async () => {
    const { pearlCameHere } = await import('./settle');
    h.docs = [doc('2026-W52.m_a'), doc('2026-W52.m_b')];
    h.grant.mockResolvedValue({ duplicate: true });
    await run(AT);
    expect(pearlCameHere('2026-W52')).toBe(false);
  });
  it('waits for the connection, and leaves a set kept for me alone', async () => {
    h.docs = [sealedMine(), doc('2026-W51.m_a.own', { private: true })];
    h.reveal.mockRejectedValue(new OfflineError());
    await expect(run(AT + SEAL_MS)).resolves.toBeUndefined();
    expect(h.partnerNote).not.toHaveBeenCalled();
    await run(AT + SEAL_MS);
    expect(h.reveal.mock.calls.map((c) => c[1] as string)).toEqual(['2026-W52.m_a', '2026-W52.m_a']);
  });
  it('does nothing while nobody else is on the Raft', async () => {
    h.partner = null;
    h.docs = [sealedMine()];
    await run(AT + SEAL_MS);
    expect(h.reveal).not.toHaveBeenCalled();
  });
});
