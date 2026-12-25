// The live versus link on two simulated phones (spec 4.10, checklist 19).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { twoPhones } from '../testing/phones';
import type { World } from '../testing/phones';

const GAME = 'arcade-tidestack';
type Ev = { crabs: number };

let w: World;
function link(which: 'a' | 'b', bestOf: 1 | 3 = 3, rulesVersion = 1) {
  const p = w[which];
  const engine = new p.LinkEngine<Ev, string>({
    gameId: GAME, variantId: 'sprint', bestOf, rulesVersion, comfort: () => 'rolling',
    me: which === 'a' ? 'memberA' : 'memberB', partner: which === 'a' ? 'memberB' : 'memberA',
  });
  engine.start();
  engine.setPartnerOnline(true);
  return engine;
}
const counters = () => [...w.server.ids('arcade-kit.weeks'), ...w.server.ids('arcade-kit.rivalry')];

beforeEach(async () => {
  w = await twoPhones('2026-12-23T12:00:00Z');
});
afterEach(() => {
  vi.useRealTimers();
});

async function start(bestOf: 1 | 3 = 3) {
  const [a, b] = [link('a', bestOf), link('b', bestOf)];
  await w.pass(500);
  a.get().setReady(true);
  await w.pass(500);
  expect(a.get().status).toBe('waiting');
  expect(w.b.controlsOf(b.get())?.partnerReady).toBe(true);
  b.get().setReady(true);
  await w.pass(1500);
  return { a, b };
}

describe('a series', () => {
  it('starts both phones on one seed and one clock', async () => {
    const { a, b } = await start();
    expect([a.get().status, b.get().status]).toEqual(['countdown', 'countdown']);
    expect(a.get().startAt).toBe(b.get().startAt);
    expect(a.get().seed).toBe(b.get().seed);
    expect(a.get().startAt! - Date.now()).toBeGreaterThan(1500);
    await w.pass(3500);
    expect([a.get().status, b.get().status]).toEqual(['playing', 'playing']);
  });

  it('plays best of three, then pays one knot', async () => {
    const { a, b } = await start();
    for (let round = 0; round < 2; round++) {
      await w.pass(6000);
      expect(a.get().status).toBe('playing');
      a.get().finishRound({ score: 100, survived: true });
      await w.pass(200);
      expect(b.get().partnerResult).toEqual({ score: 100, survived: true });
      b.get().finishRound({ score: 900, survived: false });
      await w.pass(500);
    }
    await w.pass(3000);
    for (const e of [a, b]) expect(e.get()).toMatchObject({ status: 'ended', series: { winner: 'memberA', need: 2 } });
    expect(a.get().series).toMatchObject({ myWins: 2, partnerWins: 0 });
    expect(counters()).toHaveLength(2);
    expect(w.server.data('arcade-kit.rivalry', `${GAME}.memberA`)).toEqual({ wins: 1 });

    a.get().rematch();
    b.get().rematch();
    await w.pass(1500);
    expect(a.get()).toMatchObject({ status: 'countdown', rounds: [] });
  });

  it('will not start on different rules', async () => {
    const [a, b] = [link('a', 1, 1), link('b', 1, 2)];
    await w.pass(300);
    a.get().setReady(true);
    b.get().setReady(true);
    await w.pass(3000);
    expect(a.get().status).toBe('waiting');
    expect(w.a.controlsOf(a.get())?.versionsDiffer).toBe(true);
  });
});

describe('during a round', () => {
  it('delivers each event exactly once, also across a three second drop', async () => {
    const { a, b } = await start();
    await w.pass(4000);
    const got: number[] = [];
    b.get().onEvent((e) => got.push(e.crabs));
    a.get().send({ crabs: 1 });
    await w.pass(200);
    w.b.phone.muted = true;
    a.get().send({ crabs: 2 });
    a.get().send({ crabs: 3 });
    await w.pass(3000);
    expect(got).toEqual([1]);
    w.b.phone.muted = false;
    await w.pass(1000);
    expect(got).toEqual([1, 2, 3]);
    await w.pass(3000);
    expect(got).toEqual([1, 2, 3]);
    expect(a.get().status).toBe('playing');
  });

  it('keeps events that arrive before anyone listens', async () => {
    const { a, b } = await start();
    await w.pass(4000);
    a.get().send({ crabs: 4 });
    await w.pass(200);
    const got: number[] = [];
    b.get().onEvent((e) => got.push(e.crabs));
    expect(got).toEqual([4]);
  });

  it('sends mini-views about three times a second, latest first', async () => {
    const { a, b } = await start();
    await w.pass(4000);
    const seen = new Set<string>();
    b.subscribe(() => {
      const v = b.get().partnerView;
      if (v) seen.add(v);
    });
    for (let i = 0; i < 100; i++) {
      a.get().publishView(`frame ${i}`);
      await w.pass(30);
    }
    await w.pass(500);
    expect(seen.size).toBeGreaterThanOrEqual(8);
    expect(seen.size).toBeLessThanOrEqual(11);
    expect(b.get().partnerView).toBe('frame 99');
  });
});

describe('when somebody goes', () => {
  it('voids the round and records nothing', async () => {
    const { a, b } = await start();
    await w.pass(4000);
    b.stop();
    await w.pass(1000);
    expect(a.get()).toMatchObject({ status: 'partner-away', awayReason: 'round-void' });
    expect(a.get().rounds).toEqual([{ void: true }]);
    await w.pass(60_000);
    expect(counters()).toEqual([]);
    w.a.controlsOf(a.get())!.backToLobby();
    expect(a.get().status).toBe('idle');
  });

  it('holds the spot on silence and resumes on a shared countdown', async () => {
    const { a, b } = await start();
    await w.pass(4000);
    w.b.phone.muted = true;
    await w.pass(8000);
    expect(a.get()).toMatchObject({ status: 'partner-away', awayReason: 'silent' });
    w.b.phone.muted = false;
    await w.pass(3500);
    expect([a.get().status, b.get().status]).toEqual(['countdown', 'countdown']);
    expect(a.get().startAt).toBe(b.get().startAt);
    await w.pass(5000);
    expect([a.get().status, b.get().status]).toEqual(['playing', 'playing']);
  });

  it('lets the one who stayed finish alone, as a free run', async () => {
    const { a, b } = await start();
    await w.pass(4000);
    b.stop();
    await w.pass(1000);
    w.a.controlsOf(a.get())!.continueSolo();
    expect(a.get()).toMatchObject({ status: 'playing', solo: true });
    a.get().finishRound({ score: 777, survived: true });
    await w.pass(3000);
    expect(a.get().status).toBe('ended');
    expect(w.server.data('arcade-kit.bests', `${GAME}.sprint.memberA`)).toMatchObject({ score: 777, runs: 1 });
    expect(counters()).toEqual([]);
  });

  it('picks a half-played series up again', async () => {
    const { a, b } = await start();
    await w.pass(4000);
    a.get().finishRound({ score: 9, survived: true });
    b.get().finishRound({ score: 5, survived: true });
    await w.pass(6500);
    a.get().leave();
    b.stop();
    a.stop();
    await w.pass(60_000);
    const again = link('a');
    await w.pass(300);
    expect(w.a.controlsOf(again.get())?.pickUp).toEqual({ mine: 1, theirs: 0 });
  });

  it('can be started again after a stop (development double mount)', async () => {
    const a = link('a');
    a.stop();
    a.start();
    await w.pass(300);
    expect(a.get().status).toBe('idle');
    a.get().setReady(true);
    await w.pass(300);
    expect(a.get().status).toBe('waiting');
  });
});
