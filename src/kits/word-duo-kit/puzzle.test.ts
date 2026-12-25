import { describe, expect, it, vi } from 'vitest';
import { ensurePuzzleCore, localPuzzleCore, readPuzzle, setTeaseCore } from './puzzle';
import { seedFor } from './raft-day';
import { pair, solo, type FakePhone } from './testing/fake-io';

const M = 'word-tide-table';
const KEY = '2026-12-25';
const OPTS = { genVersion: 1, dictVersion: 'd1' };
type Grid = { letters: string };

/** Every stored puzzle this phone could have shown, on every change of the collection. */
function exposures(phone: FakePhone): string[] {
  const seen: string[] = [];
  phone.db.subscribe(`${M}.daily`, () => {
    const p = readPuzzle<Grid>(phone.db.get(`${M}.daily`, KEY));
    if (p && seen[seen.length - 1] !== p.payload.letters) seen.push(p.payload.letters);
  });
  return seen;
}

describe('ensurePuzzle', () => {
  it('stores the generated puzzle with its seed and author', async () => {
    const { raft, robin } = pair();
    const generate = vi.fn((seed: number): Grid => ({ letters: `L${seed}` }));
    const p = await ensurePuzzleCore(robin, M, KEY, generate, OPTS);
    const seed = seedFor('raft_demo', M, 'daily', KEY);
    expect(p).toEqual({ key: KEY, kind: 'daily', seed, payload: { letters: `L${seed}` }, genVersion: 1, dictVersion: 'd1', createdBy: 'm_robin', createdAt: raft.clock, tease: undefined });
    await ensurePuzzleCore(robin, M, KEY, generate, OPTS);
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it('settles a race: one document, both phones see the winner only', async () => {
    const { raft, robin, sam } = pair();
    const shown = [exposures(robin), exposures(sam)];
    const [a, b] = await Promise.all([
      ensurePuzzleCore(robin, M, KEY, (): Grid => ({ letters: 'ROBIN' }), OPTS),
      ensurePuzzleCore(sam, M, KEY, (): Grid => ({ letters: 'SAMMY' }), OPTS),
    ]);
    expect(a).toEqual(b);
    expect(raft.docs.size).toBe(1);
    expect(shown).toEqual([[a.payload.letters], [a.payload.letters]]);
  });

  it('waits for the winner’s copy when it has not arrived yet', async () => {
    const { robin, sam } = pair();
    await sam.db.load(`${M}.daily`);
    sam.receiving = false;
    await ensurePuzzleCore(robin, M, KEY, (): Grid => ({ letters: 'ROBIN' }), OPTS);
    const waiting = ensurePuzzleCore(sam, M, KEY, (): Grid => ({ letters: 'SAMMY' }), OPTS);
    setTimeout(() => {
      sam.receiving = true;
      sam.pull();
    }, 20);
    expect((await waiting).payload.letters).toBe('ROBIN');
  });

  it('gives up after five seconds without it', async () => {
    vi.useFakeTimers();
    try {
      const { robin, sam } = pair();
      await sam.db.load(`${M}.daily`);
      sam.receiving = false;
      await ensurePuzzleCore(robin, M, KEY, (): Grid => ({ letters: 'ROBIN' }), OPTS);
      const outcome = expect(ensurePuzzleCore(sam, M, KEY, (): Grid => ({ letters: 'SAMMY' }), OPTS)).rejects.toMatchObject({ code: 'not-ready' });
      await vi.advanceTimersByTimeAsync(5_100);
      await outcome;
    } finally {
      vi.useRealTimers();
    }
  });

  it('needs the server to create, but not to open again', async () => {
    const { raft, robin } = pair();
    robin.online(false);
    await expect(ensurePuzzleCore(robin, M, KEY, (): Grid => ({ letters: 'A' }), OPTS)).rejects.toMatchObject({ name: 'OfflineError' });
    robin.online(true);
    await ensurePuzzleCore(robin, M, KEY, (): Grid => ({ letters: 'A' }), OPTS);
    robin.online(false);
    expect((await ensurePuzzleCore(robin, M, KEY, (): Grid => ({ letters: 'B' }), OPTS)).payload.letters).toBe('A');
    expect(raft.docs.size).toBe(1);
  });

  it('refuses bad keys and payloads that are too large', async () => {
    const { raft, robin } = pair();
    const make = (): Grid => ({ letters: 'x'.repeat(16_000) });
    await expect(ensurePuzzleCore(robin, M, KEY, make, OPTS)).rejects.toMatchObject({ code: 'too-large' });
    await expect(ensurePuzzleCore(robin, M, 'a/b', make, OPTS)).rejects.toMatchObject({ code: 'invalid' });
    await expect(ensurePuzzleCore(robin, M, 'k'.repeat(61), make, OPTS)).rejects.toMatchObject({ code: 'invalid' });
    await expect(ensurePuzzleCore(robin, M, KEY, () => { throw new Error('no grid'); }, OPTS)).rejects.toThrow('no grid');
    expect(raft.docs.size).toBe(0);
  });
});

describe('local puzzles', () => {
  it('are remembered for the session, work offline and write nothing', () => {
    const { raft, robin } = solo();
    robin.online(false);
    const generate = vi.fn((seed: number) => ({ seed }));
    const a = localPuzzleCore(robin, M, 'p1', generate, { ...OPTS, kind: 'practice' });
    expect(localPuzzleCore(robin, M, 'p1', generate, { ...OPTS, kind: 'practice' })).toBe(a);
    expect(generate).toHaveBeenCalledTimes(1);
    expect(a.seed).toBe(seedFor('raft_demo', M, 'practice', 'p1'));
    expect(raft.docs.size).toBe(0);
  });
});

describe('tease', () => {
  it('is one per puzzle, tidied, and the first one stands', async () => {
    const { robin, sam } = pair();
    await ensurePuzzleCore(robin, M, KEY, (): Grid => ({ letters: 'A' }), OPTS);
    await setTeaseCore(robin, M, KEY, '  Bring \n snacks. ');
    await setTeaseCore(sam, M, KEY, 'Too slow');
    const tease = readPuzzle<Grid>(sam.db.get(`${M}.daily`, KEY))?.tease;
    expect(tease).toMatchObject({ by: 'm_robin', text: 'Bring snacks.' });
    expect(readPuzzle<Grid>(sam.db.get(`${M}.daily`, KEY))?.payload).toEqual({ letters: 'A' });
  });
  it('refuses empty, long and homeless teases', async () => {
    const { robin } = pair();
    await expect(setTeaseCore(robin, M, KEY, 'hi')).rejects.toMatchObject({ code: 'not-ready' });
    await ensurePuzzleCore(robin, M, KEY, (): Grid => ({ letters: 'A' }), OPTS);
    await expect(setTeaseCore(robin, M, KEY, ' \n ')).rejects.toMatchObject({ code: 'invalid' });
    await expect(setTeaseCore(robin, M, KEY, 'x'.repeat(61))).rejects.toMatchObject({ code: 'invalid' });
  });
});
