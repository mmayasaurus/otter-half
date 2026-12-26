// @vitest-environment happy-dom
// The hooks, driven by the fake phones.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', async (original) => ({ ...(await original<object>()), ...(await import('./testing/stage')).fakeSdk }));

import { useGhost, saveGhost } from './ghost';
import { useHintGifts } from './hints';
import { usePuzzleMail } from './mail';
import { usePuzzle } from './puzzle';
import { useRaftDay } from './raft-day';
import { submitCore, useSealedRound } from './sealed';
import { useBothPlayedTally } from './tally';
import { pair, solo, type FakePhone } from './testing/fake-io';
import { stage } from './testing/stage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const M = 'word-tide-table';
let root: Root | null = null;

async function render<T>(phone: FakePhone, hook: () => T): Promise<{ readonly now: T; readonly all: T[] }> {
  stage.phone = phone;
  const seen = { now: undefined as T, all: [] as T[] };
  function Probe(): null {
    seen.now = hook();
    seen.all.push(seen.now);
    return null;
  }
  root = createRoot(document.createElement('div'));
  await act(async () => root?.render(<Probe />));
  return seen;
}
const settle = (ms = 150): Promise<void> => act(async () => new Promise((r) => setTimeout(r, ms)));

afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  vi.useRealTimers();
});

describe('usePuzzle', () => {
  const opts = { genVersion: 1, dictVersion: 'd' };

  it('reports offline, then recovers by itself when the connection is back', async () => {
    const { raft, robin } = pair();
    robin.online(false);
    const generate = vi.fn((seed: number) => ({ letters: `L${seed}` }));
    const h = await render(robin, () => usePuzzle(M, 'k1', generate, opts));
    await settle();
    expect(h.now).toMatchObject({ status: 'offline', puzzle: null });
    await act(async () => robin.online(true));
    await settle();
    expect(h.now).toMatchObject({ status: 'ready', createdByMe: true, versionSkew: false });
    expect(generate).toHaveBeenCalledTimes(1); // the first attempt's letters are used again
    expect(raft.docs.size).toBe(1);
    expect(h.all.every((x) => x.status === 'ready' || x.puzzle === null)).toBe(true);
  });

  it('works offline for this phone only', async () => {
    const { raft, robin } = pair();
    robin.online(false);
    const h = await render(robin, () => usePuzzle(M, 'practice-1', (seed) => ({ seed }), { ...opts, kind: 'practice', scope: 'local' }));
    await settle();
    expect(h.now.status).toBe('ready');
    expect(raft.docs.size).toBe(0);
  });

  it('shows an error when the generator throws, and tries again on request', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let broken = true;
    const h = await render(pair().robin, () => usePuzzle(M, 'k2', () => {
      if (broken) throw new Error('no vowels');
      return { ok: 1 };
    }, opts));
    await settle();
    expect(h.now.status).toBe('error');
    broken = false;
    await act(async () => h.now.retry());
    await settle();
    expect(h.now.puzzle?.payload).toEqual({ ok: 1 });
  });

  it('is idle until enabled, and notices another version', async () => {
    const { robin } = pair();
    const idle = await render(robin, () => usePuzzle(M, 'k3', () => ({ a: 1 }), { ...opts, enabled: false }));
    await settle();
    expect(idle.now).toMatchObject({ status: 'idle', puzzle: null });
    await act(async () => root?.unmount());
    await render(robin, () => usePuzzle(M, 'k3', () => ({ a: 1 }), opts));
    await settle();
    await act(async () => root?.unmount());
    const newer = await render(robin, () => usePuzzle(M, 'k3', () => ({ a: 2 }), { ...opts, genVersion: 2 }));
    expect(newer.now).toMatchObject({ status: 'ready', versionSkew: true, puzzle: { payload: { a: 1 } } });
  });
});

describe('useRaftDay', () => {
  it('stores the zone once and rolls over while the app is open', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { raft, robin } = pair();
    const h = await render(robin, () => useRaftDay());
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(h.now).toMatchObject({ ready: true, provisional: false });
    const day = h.now.dayKey;
    const wait = h.now.nextRolloverAt - raft.clock;
    await act(async () => {
      raft.clock += wait + 600;
      await vi.advanceTimersByTimeAsync(wait + 600);
    });
    expect(h.now.dayKey > day).toBe(true);
    expect(h.now.nextRolloverAt).toBeGreaterThan(raft.clock);
  });

  it('is provisional offline', async () => {
    const { robin } = solo();
    robin.online(false);
    const h = await render(robin, () => useRaftDay());
    expect(h.now).toMatchObject({ ready: false, provisional: true });
    await act(async () => robin.online(true));
    expect(h.now.ready).toBe(true);
  });
});

describe('useSealedRound', () => {
  it('closes at closing time and opens a lonely strict result through my pass', async () => {
    const { raft, robin, sam } = pair();
    const opts = { sealing: 'strict' as const, closesAt: raft.clock + 5000 };
    await submitCore(robin, M, 'r1', { n: 1 }, opts);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const h = await render(sam, () => useSealedRound<{ n: number }>(M, 'r1', opts));
    expect(h.now.round).toMatchObject({ phase: 'partner-in', theirs: null });
    await act(async () => {
      raft.clock += 5100;
      await vi.advanceTimersByTimeAsync(5100);
    });
    expect(h.now.round).toMatchObject({ phase: 'closed', myDone: false, theirs: { n: 1 } });
  });

  it('opened offline after closing time, it passes once the connection is back', async () => {
    const { raft, robin, sam } = pair();
    const opts = { sealing: 'strict' as const, closesAt: raft.clock + 5000 };
    await submitCore(robin, M, 'r1', { n: 1 }, opts);
    raft.clock += 6000;
    sam.online(false);
    const set = vi.spyOn(sam.db, 'set');
    const h = await render(sam, () => useSealedRound<{ n: number }>(M, 'r1', opts));
    await settle(20);
    expect(h.now.round).toMatchObject({ phase: 'closed', theirDone: true, theirs: null });
    expect(set).not.toHaveBeenCalled();
    await act(async () => sam.online(true));
    await settle(20);
    expect(h.now.round).toMatchObject({ phase: 'closed', myDone: false, theirs: { n: 1 } });
    expect(set).toHaveBeenCalledOnce();
  });

  it('goes from idle to ready to seen, and keeps its functions stable', async () => {
    const { robin, sam } = pair();
    const h = await render(robin, () => useSealedRound<{ n: number }>(M, 'r2', { notify: false }));
    const { submit, markSeen } = h.now;
    expect(h.now.round.phase).toBe('idle');
    await act(async () => submit({ n: 1 }).then(() => undefined));
    expect(h.now.round.phase).toBe('waiting');
    await act(async () => submitCore(sam, M, 'r2', { n: 2 }).then(() => undefined));
    expect(h.now.round).toMatchObject({ phase: 'ready', theirs: { n: 2 } });
    expect(h.now.submit).toBe(submit);
    expect(h.now.markSeen).toBe(markSeen);
  });
});

describe('with one member', () => {
  it('every hook renders and every send refuses cleanly', async () => {
    const h = await render(solo().robin, () => ({
      day: useRaftDay(), round: useSealedRound<{ n: number }>(M, 'r').round, gifts: useHintGifts(M, 'k'),
      mail: usePuzzleMail<{ a: number }, string>(M), ghost: useGhost(M, 'r'), tally: useBothPlayedTally(M),
    }));
    expect(h.now.round.theirDone).toBe(false);
    expect(h.now.gifts.canSend).toBe(false);
    expect(h.now.ghost).toBeNull();
    await expect(h.now.gifts.send('letter', 'E')).rejects.toMatchObject({ code: 'forbidden' });
    await expect(h.now.mail.send({ kind: 'x', pub: { a: 1 } })).rejects.toMatchObject({ code: 'forbidden' });
  });
});

describe('mail and ghosts', () => {
  it('sweeps by itself once the recipient has solved', async () => {
    const { robin, sam } = pair();
    const h = await render(robin, () => usePuzzleMail<{ grid: string }, string>(M));
    let id = '';
    await act(async () => {
      id = await h.now.send({ kind: 'hunt', pub: { grid: 'A' }, secret: 'psst', notify: false });
    });
    const { finishMailCore } = await import('./mail');
    expect(sam.db.get(`${M}.mail-secret`, id)).toBeUndefined();
    await act(async () => finishMailCore(sam, M, id, 'solved'));
    await settle(20);
    expect(sam.db.get(`${M}.mail-secret`, id)?.data).toMatchObject({ secret: 'psst' });
    expect(h.now.sent[0].secretOpen).toBe(true);
  });

  it('opens every secret when more mail is finished during a sweep', async () => {
    const { robin, sam } = pair();
    const h = await render(robin, () => usePuzzleMail<{ grid: string }, string>(M));
    const ids: string[] = [];
    await act(async () => {
      for (const grid of ['A', 'B', 'C']) ids.push(await h.now.send({ kind: 'hunt', pub: { grid }, secret: grid, notify: false }));
    });
    const reveal = robin.db.reveal.bind(robin.db);
    vi.spyOn(robin.db, 'reveal').mockImplementation(async (coll, id) => {
      await new Promise((r) => setTimeout(r, 30));
      return reveal(coll, id);
    });
    const { finishMailCore, sweepMail } = await import('./mail');
    for (const id of ids) {
      await act(async () => finishMailCore(sam, M, id, 'solved'));
      await settle(10);
    }
    await act(async () => void (await sweepMail(M)));
    expect(sam.db.list(`${M}.mail-secret`)).toHaveLength(3);
    expect(robin.db.reveal).toHaveBeenCalledTimes(3);
  });

  it('reads back my own run', async () => {
    const { robin } = pair();
    const h = await render(robin, () => useGhost(M, 'r', 'me'));
    const run = { by: 'm_robin', events: [{ t: 1, k: 'w' }], durationMs: 5, finalScore: 1 };
    await act(async () => saveGhost(M, 'r', run, { notify: false }).then(() => undefined));
    expect(h.now).toEqual(run);
  });
});
