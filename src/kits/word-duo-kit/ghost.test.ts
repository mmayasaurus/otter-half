import { describe, expect, it } from 'vitest';
import { GHOST_KEEP_DAYS, GHOST_MAX_BYTES, GHOST_MAX_EVENTS, GHOST_MAX_MS } from './config';
import { createGhostRecorder, ghostAt, ghostId, ghostIndexAt, packRun, saveGhostCore, unpackRun, type GhostDoc } from './ghost';
import { jsonBytes } from './hash';
import { pair, solo } from './testing/fake-io';
import type { GhostRun } from './types';

const M = 'word-tidepool';
const DAY = 86_400_000;

function clocked() {
  const time = { at: 1_000_000 };
  return { time, rec: createGhostRecorder(() => time.at, 'm_robin') };
}
const run = (finalScore = 10, by = 'm_robin'): GhostRun => ({ by, events: [{ t: 100, k: 'w', v: 'TIDE', s: finalScore }], durationMs: 200, finalScore });

describe('recorder', () => {
  it('needs a start, never goes back in time and restarts cleanly', () => {
    const { time, rec } = clocked();
    expect(() => rec.mark('w')).toThrow(expect.objectContaining({ code: 'not-ready' }));
    expect(() => rec.finish(0)).toThrow(expect.objectContaining({ code: 'not-ready' }));
    rec.start();
    expect(rec.running).toBe(true);
    time.at += 500;
    rec.mark('w', 'KELP', 4);
    time.at -= 300; // the server clock was corrected
    rec.mark('w', 'WAVE', 8);
    time.at += 1000;
    const done = rec.finish(8);
    expect(done).toEqual({ by: 'm_robin', events: [{ t: 500, k: 'w', v: 'KELP', s: 4 }, { t: 500, k: 'w', v: 'WAVE', s: 8 }], durationMs: 1200, finalScore: 8 });
    expect(rec.finish(99)).toBe(done);
    rec.mark('w', 'TOO SLOW');
    expect(done.events).toHaveLength(2);
    rec.start();
    expect(rec.finish(0).events).toEqual([]);
  });

  it('checks its input', () => {
    const { rec } = clocked();
    rec.start();
    for (const k of ['', 'long', 'W', 'a b']) expect(() => rec.mark(k)).toThrow(expect.objectContaining({ code: 'invalid' }));
    expect(() => rec.mark('w', Number.NaN)).toThrow(expect.objectContaining({ code: 'invalid' }));
    rec.mark('!', 'x'.repeat(40));
    expect(rec.finish(0).events[0].v).toHaveLength(24);
  });

  it('caps the number of events', () => {
    const { time, rec } = clocked();
    rec.start();
    for (let i = 0; i < GHOST_MAX_EVENTS + 5; i++) {
      time.at += 1;
      rec.mark('r');
    }
    const done = rec.finish(7);
    expect(done.events).toHaveLength(GHOST_MAX_EVENTS);
    expect(done).toMatchObject({ truncated: true, finalScore: 7 });
  });

  it('caps the packed size', () => {
    const { time, rec } = clocked();
    rec.start();
    for (let i = 0; i < 200; i++) {
      time.at += 999;
      rec.mark('w', 'ABCDEFGHIJKLMNOPQRSTUVWX', i * 10);
    }
    const done = rec.finish(1);
    expect(done.truncated).toBe(true);
    expect(jsonBytes(packRun(done).ev)).toBeLessThanOrEqual(GHOST_MAX_BYTES);
    expect(jsonBytes(packRun(done))).toBeLessThanOrEqual(4000);
  });

  it('caps the length', () => {
    const { time, rec } = clocked();
    rec.start();
    time.at += GHOST_MAX_MS;
    rec.mark('w');
    time.at += 1;
    rec.mark('w');
    expect(rec.finish(0)).toMatchObject({ truncated: true, events: [{ t: GHOST_MAX_MS, k: 'w' }] });
  });

  it('packs a busy three-minute round under 2 KB', () => {
    const { time, rec } = clocked();
    rec.start();
    for (let i = 0; i < 60; i++) {
      time.at += 2900;
      rec.mark('w', 'BREAKERS', 5 * i);
    }
    const done = rec.finish(300);
    const packed = packRun(done);
    expect(jsonBytes(packed)).toBeLessThan(2000);
    expect(unpackRun({ ...packed, by: 'm_robin' })).toEqual(done);
  });

  it('keeps events without a value or a score apart when packed', () => {
    const r: GhostRun = { by: 'a', durationMs: 9, finalScore: 2, events: [{ t: 1, k: 'h' }, { t: 2, k: 'x', s: 1 }, { t: 3, k: 'r', v: 0 }] };
    expect(packRun(r).ev).toEqual([[1, 'h'], [2, 'x', null, 1], [3, 'r', 0]]);
    expect(unpackRun({ ...packRun(r), by: 'a' })).toEqual(r);
    expect(unpackRun({ by: 'a' })).toBeNull();
  });
});

describe('replay', () => {
  const r: GhostRun = { by: 'a', durationMs: 1000, finalScore: 9, events: [{ t: 100, k: 'h' }, { t: 200, k: 'w', s: 3 }, { t: 200, k: 'x' }, { t: 700, k: 'w', s: 8 }] };
  it('counts the events up to a moment', () => {
    expect([-5, 0, 99, 100, 199, 200, 699, 700, 9999].map((e) => ghostIndexAt(r, e))).toEqual([0, 0, 0, 1, 1, 3, 3, 4, 4]);
  });
  it('gives the stepped score and ends on the final one', () => {
    expect(ghostAt(r, 150)).toEqual({ events: r.events.slice(0, 1), score: 0, done: false });
    expect(ghostAt(r, 200)).toMatchObject({ score: 3, done: false });
    expect(ghostAt(r, 999)).toMatchObject({ score: 8, done: false });
    expect(ghostAt(r, 1000)).toMatchObject({ score: 9, done: true });
    expect(ghostAt({ by: 'a', events: [], durationMs: 0, finalScore: 0 }, 0)).toEqual({ events: [], score: 0, done: true });
  });
});

describe('saveGhost', () => {
  it('keeps the first run unless told otherwise', async () => {
    const { robin } = pair();
    const score = (): number | undefined => robin.db.get<GhostDoc>(`${M}.ghosts`, ghostId('r1', 'm_robin'))?.data.score;
    expect(await saveGhostCore(robin, M, 'r1', run(10))).toEqual({ saved: true });
    expect(await saveGhostCore(robin, M, 'r1', run(99))).toEqual({ saved: false });
    expect(await saveGhostCore(robin, M, 'r1', run(10), { replace: 'if-better' })).toEqual({ saved: false });
    expect(await saveGhostCore(robin, M, 'r1', run(11), { replace: 'if-better' })).toEqual({ saved: true });
    expect(score()).toBe(11);
    expect(await saveGhostCore(robin, M, 'r1', run(1), { replace: 'always' })).toEqual({ saved: true });
    expect(score()).toBe(1);
  });

  it('tells the partner once there is something to race, and clears my notice when I have raced', async () => {
    const { robin, sam } = pair();
    await saveGhostCore(robin, M, 'r1', run());
    expect(robin.platform.notices).toEqual([expect.objectContaining({ key: `${M}:ghost:r1:m_sam`, body: 'Robin left a run to race in Test Game.' })]);
    await saveGhostCore(sam, M, 'r1', run(5, 'm_sam'));
    expect(sam.platform.notices).toHaveLength(0);
    expect(sam.platform.cleared).toEqual([`${M}:ghost:r1:m_sam`]);
    await saveGhostCore(robin, M, 'r2', run(), { notify: false });
    expect(robin.platform.notices).toHaveLength(1);
  });

  it('works offline and alone, and refuses what is too large', async () => {
    const { raft, robin } = solo();
    robin.online(false);
    expect(await saveGhostCore(robin, M, 'r1', run())).toEqual({ saved: true });
    robin.online(true);
    expect(raft.docs.size).toBe(1);
    const huge: GhostRun = { ...run(), events: Array.from({ length: 400 }, (_, i) => ({ t: i * 100, k: 'w', v: 'ABCDEFGH' })) };
    await expect(saveGhostCore(robin, M, 'r2', huge)).rejects.toMatchObject({ code: 'too-large' });
  });

  it('prunes only my own old runs that are not kept, twenty at a time', async () => {
    const { raft, robin, sam } = pair();
    for (let i = 0; i < 25; i++) await saveGhostCore(robin, M, `old${i}`, run());
    await saveGhostCore(robin, M, 'treasure', run(), { keep: true });
    await saveGhostCore(sam, M, 'old0', run(1, 'm_sam'));
    raft.clock += GHOST_KEEP_DAYS * DAY;
    await saveGhostCore(robin, M, 'edge', run());
    expect(raft.docs.size).toBe(28); // exactly 14 days old is not too old
    raft.clock += 1;
    await saveGhostCore(robin, M, 'new', run());
    expect(raft.docs.size).toBe(9);
    await saveGhostCore(robin, M, 'new2', run());
    expect([...raft.docs.keys()].map((k) => k.split('/')[1]).sort()).toEqual(['r.edge.m_robin', 'r.new.m_robin', 'r.new2.m_robin', 'r.old0.m_sam', 'r.treasure.m_robin']);
  });
});
