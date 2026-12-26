// The live versus link on two simulated phones (spec 4.10, checklist 19).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { twoPhones } from '../testing/phones';
import type { World } from '../testing/phones';

const GAME = 'arcade-tidestack';
type Ev = { crabs: number };

let w: World;
function link(which: 'a' | 'b', bestOf: 1 | 3 = 3, rulesVersion = 1, soloRuns?: boolean) {
  const p = w[which];
  const engine = new p.LinkEngine<Ev, string>({
    gameId: GAME, variantId: 'sprint', bestOf, rulesVersion, soloRuns, comfort: () => 'rolling',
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

async function start(bestOf: 1 | 3 = 3, soloRuns?: boolean) {
  const [a, b] = [link('a', bestOf, 1, soloRuns), link('b', bestOf, 1, soloRuns)];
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

describe('the partner goes after I have finished my round', () => {
  /** A has a result in, B's phone dies without a word. */
  async function stranded(bestOf: 1 | 3 = 3, soloRuns?: boolean) {
    const { a, b } = await start(bestOf, soloRuns);
    await w.pass(4000);
    a.get().finishRound({ score: 100, survived: true });
    await w.pass(300);
    w.b.phone.setOnline(false);
    b.stop();
    a.setPartnerOnline(false);
    await w.pass(8000);
    expect(a.get()).toMatchObject({ status: 'partner-away', awayReason: 'silent' });
    return a;
  }
  /** Both can start a new round together. */
  async function startsAgain() {
    const a = link('a');
    a.setPartnerOnline(false);
    await w.pass(1000);
    expect(a.get().status).toBe('idle');
    w.b.phone.setOnline(true);
    await w.pass(1000);
    const b = link('b');
    a.setPartnerOnline(true);
    await w.pass(500);
    a.get().setReady(true);
    b.get().setReady(true);
    await w.pass(9000);
    return [a.get().status, b.get().status];
  }

  it('offers no second go at a finished board, and keeps my score as a run of my own', async () => {
    const a = await stranded();
    expect(w.a.controlsOf(a.get())!.finished).toBe(true);
    w.a.controlsOf(a.get())!.continueSolo();
    await w.pass(3000);
    expect(a.get().status).toBe('ended');
    expect(a.get().solo).toBeUndefined();
    expect(w.server.data('arcade-kit.bests', `${GAME}.sprint.memberA`)).toMatchObject({ score: 100, runs: 1 });
    expect(w.server.data('arcade-kit.links', `${GAME}.sprint`)).toMatchObject({ phase: 'lobby', rounds: [{ void: true }] });
    expect(counters()).toEqual([]);
  });

  it('leaves no run behind when the game wants none from its rounds', async () => {
    const a = await stranded(3, false);
    expect(w.a.controlsOf(a.get())).toMatchObject({ finished: true, soloRuns: false });
    w.a.controlsOf(a.get())!.saveForLater();
    await w.pass(3000);
    expect(a.get().status).toBe('ended');
    expect(w.a.controlsOf(a.get())!.kept).toBeUndefined();
    expect(w.server.ids('arcade-kit.bests')).toEqual([]);
    expect(w.server.data('arcade-kit.links', `${GAME}.sprint`)).toMatchObject({ phase: 'lobby', rounds: [{ void: true }] });
  });

  it('keeps no run of a board finished alone either, when the game wants none', async () => {
    const { a } = await start(3, false);
    await w.pass(4000);
    w.b.phone.setOnline(false);
    await w.pass(8000);
    w.a.controlsOf(a.get())!.continueSolo();
    await w.pass(500);
    expect(a.get()).toMatchObject({ status: 'playing', solo: true });
    a.get().finishRound({ score: 700, survived: true });
    a.get().finishRound({ score: 700, survived: true });
    await w.pass(3000);
    expect(a.get().status).toBe('ended');
    expect(w.server.ids('arcade-kit.bests')).toEqual([]);
  });

  it('can be saved for later and started again', async () => {
    const a = await stranded();
    w.a.controlsOf(a.get())!.saveForLater();
    a.stop();
    await w.pass(3000);
    expect(w.server.data('arcade-kit.links', `${GAME}.sprint`)).toMatchObject({ phase: 'lobby' });
    expect(w.server.data('arcade-kit.bests', `${GAME}.sprint.memberA`)).toMatchObject({ score: 100, runs: 1 });
    const again = await startsAgain();
    expect(again.every((s) => s === 'countdown' || s === 'playing')).toBe(true);
  });

  it('is a plain ready check after a reload, and a new round starts from there', async () => {
    const a = await stranded();
    a.stop();
    await w.pass(3000);
    const again = await startsAgain();
    expect(again.every((s) => s === 'countdown' || s === 'playing')).toBe(true);
  });

  it('gets me out of the old round even while I am alone', async () => {
    const a = await stranded();
    a.stop();
    await w.pass(600_000);
    const again = link('a');
    again.setPartnerOnline(false);
    await w.pass(1000);
    again.get().setReady(true);
    await w.pass(8000);
    expect(again.get().status).toBe('waiting');
    expect(w.server.data('arcade-kit.links', `${GAME}.sprint`)).toMatchObject({ phase: 'lobby' });
  });
});

describe('the partner is still playing when I come back to the room', () => {
  it('waits for their result instead of taking the round away', async () => {
    const { a, b } = await start();
    await w.pass(4000);
    a.get().finishRound({ score: 100, survived: true });
    await w.pass(300);
    a.stop();
    await w.pass(500);
    const again = link('a');
    await w.pass(3000);
    expect(again.get().status).toBe('idle');
    again.get().setReady(true);
    await w.pass(20_000);
    expect(again.get().status).toBe('waiting');
    b.get().finishRound({ score: 50, survived: true });
    await w.pass(1000);
    expect(again.get()).toMatchObject({ status: 'countdown', rounds: [{ winner: 'memberA' }] });
  });
});

describe('leaving while the partner has already finished', () => {
  it('floats the round free and keeps their score as a run of their own', async () => {
    const { a, b } = await start();
    await w.pass(4000);
    b.get().finishRound({ score: 700, survived: true });
    await w.pass(300);
    a.stop();
    await w.pass(3000);
    expect(b.get()).toMatchObject({ status: 'partner-away', awayReason: 'round-void', rounds: [{ void: true }] });
    expect(w.b.controlsOf(b.get())!.kept).toBe(700);
    expect(w.server.data('arcade-kit.bests', `${GAME}.sprint.memberB`)).toMatchObject({ score: 700, runs: 1 });
    expect(counters()).toEqual([]);
  });
});

describe('a series that ends without me', () => {
  const paidTo = (member: string) => w.server.ids('core.grants')
    .filter((d) => w.server.data<{ key: string }>('core.grants', d)!.key.match(new RegExp(`^ak:vs:.*:${member}$`)));
  async function endWithoutA() {
    const { a, b } = await start(1);
    await w.pass(4000);
    a.get().finishRound({ score: 900, survived: true });
    await w.pass(300);
    a.stop();
    w.a.phone.setOnline(false);
    await w.pass(500);
    b.get().finishRound({ score: 100, survived: false });
    await w.pass(3000);
    expect(b.get()).toMatchObject({ status: 'ended', series: { winner: 'memberA' } });
    expect(paidTo('memberB')).toHaveLength(1);
    expect(paidTo('memberA')).toHaveLength(0);
    return b;
  }

  it('pays me and keeps my record the next time my phone settles things', async () => {
    await endWithoutA();
    w.a.phone.setOnline(true);
    w.a.kit.sweepSoon(0);
    await w.pass(8000);
    expect(paidTo('memberA')).toHaveLength(1);
    expect(w.a.services.stats.get(GAME).me).toMatchObject({ wins: 1 });
    expect(w.server.data('arcade-kit.rivalry', `${GAME}.memberA`)).toEqual({ wins: 1 });
    w.a.kit.sweepSoon(0);
    await w.pass(8000);
    expect(w.a.services.stats.get(GAME).me).toMatchObject({ wins: 1, plays: 1 });
  });

  it('pays me even when my partner has already asked for another one', async () => {
    const b = await endWithoutA();
    b.get().rematch();
    await w.pass(2000);
    w.a.phone.setOnline(true);
    w.a.kit.sweepSoon(0);
    await w.pass(8000);
    expect(paidTo('memberA')).toHaveLength(1);
    expect(w.a.services.stats.get(GAME).me).toMatchObject({ wins: 1 });
  });
});
