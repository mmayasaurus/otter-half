import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import { courtInit, courtReducer, courtResult, type CourtInput, type CourtState } from './court';
import { pilotInput, type CourtView, type Pilot } from './game';
import {
  delayFor, isChannelMsg, legFrom, legMsg, newHand, planArrival, showComing, showLeaving, stepHand,
  type ChannelMsg, type Hand, type Leg,
} from './handoff';
import { LiveGame } from './liveGame';
import { bounce, trace } from './pearl';
import { HZ, LIVE, STEP_MS, speed } from './tuning';
import type { LiveMode, Seat, VolleyEvent } from './types';

const PLAYERS = ['ada', 'bo'];
const ctx = (seat: Seat, elapsed = 5000) => ({ from: PLAYERS[seat], players: PLAYERS, elapsed });
const start = (mode: LiveMode = 'live'): CourtState => courtInit(mode)({ seed: 42 });
const slip = (s: CourtState, n = 4): CourtInput => ({ k: 'slip', rally: s.rally, serveNo: s.serveNo, n, x: 90 });

describe('the shared score', () => {
  const reduce = courtReducer('live');
  it('gives the point to the other side and the next serve to whoever scored', () => {
    const s = reduce(start(), slip(start()), ctx(0));
    expect(s).toMatchObject({ score: [0, 1], rally: 2, serveNo: 2, toward: 1, serveAt: 6400, longest: 4, last: { seat: 0, n: 4, x: 90 } });
  });
  it('counts a slip that arrives twice once', () => {
    const once = reduce(start(), slip(start()), ctx(0));
    expect(reduce(once, slip(start()), ctx(0))).toBe(once);
  });
  it('takes the first of two replays, and drops a slip from before it', () => {
    const replay: CourtInput = { k: 'replay', serveNo: 1 };
    const s = reduce(start(), replay, ctx(0, 9000));
    expect(s).toMatchObject({ score: [0, 0], rally: 1, serveNo: 2, serveAt: 12_000 });
    expect(reduce(s, replay, ctx(1, 9010))).toBe(s);
    expect(reduce(s, slip(start()), ctx(0))).toBe(s);
  });
  it('is held and let go by the same person, without a point', () => {
    const held = reduce(start(), { k: 'hold', serveNo: 1 }, ctx(1));
    expect(held).toMatchObject({ heldBy: 1, serveAt: null, serveNo: 2 });
    expect(reduce(held, { k: 'resume', serveNo: 2 }, ctx(0))).toBe(held);
    expect(reduce(held, { k: 'replay', serveNo: 2 }, ctx(0))).toBe(held);
    expect(reduce(held, { k: 'slip', rally: 1, serveNo: 2, n: 1, x: 1 }, ctx(0))).toBe(held);
    expect(reduce(held, { k: 'resume', serveNo: 2 }, ctx(1, 8000))).toMatchObject({ heldBy: null, serveAt: 11_000, serveNo: 3, score: [0, 0] });
  });
  it('ignores somebody who is not playing', () => {
    expect(reduce(start(), slip(start()), { from: 'cy', players: PLAYERS, elapsed: 0 }).serveNo).toBe(1);
  });
  it('ends at seven, or at the first slip when we play together', () => {
    let s = start();
    for (let i = 0; i < 7; i++) {
      expect(courtResult('live')(s)).toBeNull();
      s = reduce(s, slip(s), ctx(1));
    }
    expect(courtResult('live')(s)).toEqual({ winner: 0, score: [7, 0], longest: 4, rallies: 7 });
    const t = courtReducer('rally-live')(start('rally-live'), slip(start('rally-live'), 23), ctx(1));
    expect(courtResult('rally-live')(start('rally-live'))).toBeNull();
    expect(courtResult('rally-live')(t)).toEqual({ winner: null, score: [0, 0], longest: 23, rallies: 1 });
  });
});

describe('who has the pearl', () => {
  const leg = (serveNo: number, n: number, toward: Seat): Leg =>
    ({ serveNo, n, t0: 1000, toward, px: 180, start: bounce(180, toward === 0 ? 1 : 0, 0.2, 0, speed(n, false)) });
  const served = (seat: Seat): Hand => stepHand(stepHand(newHand(seat), { t: 'court', court: start() })[0], { t: 'serve', leg: leg(1, 0, 0) })[0];

  it('passes it back and forth', () => {
    let mine = served(0);
    let theirs = served(1);
    expect([mine.at, theirs.at]).toEqual(['mine', 'theirs']);
    const [after, effect] = stepHand(mine, { t: 'returned', leg: leg(1, 1, 1) });
    expect(effect).toMatchObject({ t: 'send-leg' });
    mine = after;
    theirs = stepHand(theirs, { t: 'leg', leg: leg(1, 1, 1) })[0];
    expect([mine.at, theirs.at]).toEqual(['theirs', 'mine']);
    mine = stepHand(mine, { t: 'leg', leg: leg(1, 2, 0) })[0];
    expect(mine.at).toBe('mine');
  });
  it('ignores a leg it has had, a leg of an old serve and a leg that is not for it', () => {
    const got = stepHand(served(1), { t: 'leg', leg: leg(1, 1, 1) })[0];
    const back = stepHand(got, { t: 'returned', leg: leg(1, 2, 0) })[0];
    expect(stepHand(back, { t: 'leg', leg: leg(1, 1, 1) })).toEqual([back, null]);
    const again = stepHand(back, { t: 'court', court: { ...start(), serveNo: 2 } })[0];
    expect(again.at).toBe('waiting');
    expect(stepHand(again, { t: 'leg', leg: leg(1, 3, 1) })).toEqual([again, null]);
    expect(stepHand(served(1), { t: 'leg', leg: leg(1, 1, 0) })[0].at).toBe('theirs');
  });
  it('keeps a leg that overtook the news of its serve', () => {
    const early = stepHand(served(1), { t: 'leg', leg: leg(2, 1, 1) })[0];
    expect(early.at).toBe('theirs');
    expect(stepHand(early, { t: 'court', court: { ...start(), serveNo: 2 } })[0]).toMatchObject({ at: 'mine', serveNo: 2 });
  });
  it('reports a slip once, and asks for the rally again after a silence or a pause', () => {
    const [settling, effect] = stepHand(served(0), { t: 'missed', x: 77 });
    expect(effect).toEqual({ t: 'send', input: { k: 'slip', rally: 1, serveNo: 1, n: 0, x: 77 } });
    expect(stepHand(settling, { t: 'missed', x: 77 })).toEqual([settling, null]);
    const replay = { t: 'send', input: { k: 'replay', serveNo: 1 } };
    expect(stepHand(served(1), { t: 'silence' })).toMatchObject([{ at: 'settling' }, replay]);
    const frozen = stepHand(served(0), { t: 'freeze' })[0];
    expect(stepHand(frozen, { t: 'missed', x: 1 })[1]).toBeNull();
    expect(stepHand(frozen, { t: 'thaw' })[1]).toEqual(replay);
  });
  it('sends every number of a leg unrounded, and refuses anything else', () => {
    const one = leg(3, 7, 1);
    const wire = JSON.parse(JSON.stringify(legMsg(one))) as unknown;
    expect(isChannelMsg(wire) && wire.k === 'leg' && legFrom(wire)).toEqual(one);
    expect(isChannelMsg({ k: 'leg', s: 1 })).toBe(false);
    expect(isChannelMsg({ k: 'p', s: 1, x: 'left', w: 76 })).toBe(false);
    expect(isChannelMsg(null)).toBe(false);
  });
});

describe('hiding the delay', () => {
  const path = trace(bounce(180, 0, 0.4, 0, 640), []);
  const mid = path.mid * STEP_MS;
  const face = path.face * STEP_MS;
  it('stays within its limits', () => {
    expect([null, 0, 80, 400].map(delayFor)).toEqual([120, 60, 120, 180]);
  });
  it('a leaving pearl is on time to the midline and exactly late at the far face, without a jump', () => {
    for (const delay of [60, 120, 180]) {
      expect(showLeaving(mid, path, delay)).toBe(mid);
      expect(showLeaving(face + delay, path, delay)).toBeCloseTo(face, 6);
      let last = 0;
      for (let t = 0; t < face + 400; t += STEP_MS) {
        const now = showLeaving(t, path, delay);
        expect(now - last).toBeGreaterThanOrEqual(0);
        expect(now - last).toBeLessThanOrEqual(STEP_MS + 1e-6);
        last = now;
      }
    }
  });
  it('a coming pearl catches up by at most half again, and is on time in my half', () => {
    for (const age of [20, 90, 200, 700]) {
      const { lag, defer } = planArrival(age, path, 120);
      expect(lag + defer).toBeCloseTo(Math.max(120, age), 6);
      expect(lag).toBeLessThanOrEqual(mid / 3 + 1e-9);
      expect(showComing(lag, path, lag)).toBe(0);
      expect(showComing(mid + 50, path, lag)).toBe(mid + 50);
      const rate = showComing(lag + 10, path, lag) / 10;
      expect(rate).toBeLessThanOrEqual(1.5 + 1e-9);
      expect(rate).toBeGreaterThanOrEqual(1);
    }
  });
});

// ---------------------------------------------------------------- two whole phones and a slow line

interface Rig {
  games: [LiveGame, LiveGame];
  court: () => CourtState;
  run: (ms: number, until?: () => boolean) => void;
  pilots: [Pilot, Pilot];
  events: [VolleyEvent[], VolleyEvent[]];
  pause: (on: boolean) => void;
  input: (seat: Seat, input: CourtInput) => void;
  lose: (fn: ((m: ChannelMsg) => boolean) | null) => void;
  each: (fn: (seat: Seat, view: CourtView) => void) => void;
  sent: ChannelMsg[];
}

/** Seat 0's phone is the host. `delay` is one way, `skew` how far seat 1's clock is off. */
function rig(o: { mode?: LiveMode; delay?: number; jitter?: number; skew?: number; seed?: number }): Rig {
  const { mode = 'live', delay = 40, jitter = 0, skew = 0, seed = 42 } = o;
  const dice = rng(seed);
  const queue: Array<{ due: number; run: () => void }> = [];
  let clock = 0;
  let paused = false;
  let state = courtInit(mode)({ seed });
  let drop: ((m: ChannelMsg) => boolean) | null = null;
  let watch: ((seat: Seat, view: CourtView) => void) | null = null;
  const sent: ChannelMsg[] = [];
  const last = [0, 0];
  const mail = (to: Seat, run: () => void): void => {
    last[to] = Math.max(last[to], clock + delay + dice.next() * jitter); // in order, like the real socket
    queue.push({ due: last[to], run });
  };
  const apply = (seat: Seat, input: CourtInput): void => {
    if (paused || courtResult(mode)(state)) return;
    const next = courtReducer(mode)(state, input, ctx(seat, clock));
    if (next === state) return;
    state = next;
    games[0].court(next);
    mail(1, () => games[1].court(next));
  };
  const pilots: [Pilot, Pilot] = ['perfect', 'perfect'];
  const make = (seat: Seat): LiveGame => new LiveGame({
    mode, seed, seat, widths: [96, 60],
    io: {
      now: () => clock + (seat === 1 ? skew : 0),
      latency: () => delay,
      send: (input) => {
        if (paused) return false;
        if (seat === 0) apply(0, input);
        else mail(0, () => apply(1, input));
        return true;
      },
      post: (msg) => {
        sent.push(msg);
        const wire = JSON.parse(JSON.stringify(msg)) as ChannelMsg;
        if (!drop?.(msg)) mail(seat === 0 ? 1 : 0, () => games[seat === 0 ? 1 : 0].receive(wire));
      },
    },
  });
  const games: [LiveGame, LiveGame] = [make(0), make(1)];
  const events: [VolleyEvent[], VolleyEvent[]] = [[], []];
  games.forEach((g) => g.court(state));
  return {
    games, pilots, events, sent,
    court: () => state,
    lose: (fn) => {
      drop = fn;
    },
    each: (fn) => {
      watch = fn;
    },
    input: apply,
    pause: (on) => {
      if (on) games.forEach((g) => g.pause());
      paused = on;
      if (!on) games.forEach((g) => g.resume());
    },
    run: (ms, until) => {
      for (let i = 0; i < ms / STEP_MS && !until?.(); i++) {
        if (!paused) clock += STEP_MS;
        for (let k = queue.findIndex((m) => m.due <= clock); k >= 0; k = queue.findIndex((m) => m.due <= clock)) queue.splice(k, 1)[0].run();
        if (paused) continue;
        for (const seat of [0, 1] as const) {
          const mine = pilotInput(pilots[seat], games[seat], seat);
          events[seat].push(...games[seat].step(seat === 0 ? [mine, {}] : [{}, mine]));
          watch?.(seat, games[seat].view());
        }
      }
    },
  };
}

const returns = (list: VolleyEvent[]): string[] => list.flatMap((e) => (e.t === 'return' ? [`${e.seat}:${e.n}`] : []));

describe('two phones', () => {
  it('keep one rally going over a slow line, and nothing ever jumps in my own half', () => {
    for (const [delay, jitter, skew] of [[20, 5, 0], [80, 20, 12], [150, 40, -15], [230, 60, 25]]) {
      const r = rig({ delay, jitter, skew });
      const seen: Array<CourtView['pearl']> = [null, null];
      let worst = 0;
      let far = 0;
      r.each((seat, view) => {
        const was = seen[seat];
        seen[seat] = view.phase === 'flight' ? view.pearl : null;
        if (!was || !view.pearl || view.phase !== 'flight') return;
        const jump = Math.sqrt((view.pearl.x - was.x) ** 2 + (view.pearl.y - was.y) ** 2);
        if (seat === 0 ? view.pearl.y >= 300 : view.pearl.y <= 300) worst = Math.max(worst, jump);
        else far = Math.max(far, jump);
      });
      r.run(40_000);
      expect(r.court()).toMatchObject({ score: [0, 0], serveNo: 1 });
      expect(worst).toBeLessThanOrEqual(20);
      expect(far).toBeLessThanOrEqual(26);
      const [a, b] = r.events.map(returns);
      expect(a.length).toBeGreaterThan(30);
      expect(a.slice(0, 30)).toEqual(b.slice(0, 30));
    }
  });

  it('play a whole match to the same score', () => {
    const r = rig({ delay: 90, jitter: 30 });
    const done = (): boolean => courtResult('live')(r.court()) !== null;
    let turn = 0;
    while (!done() && turn < 40) {
      r.pilots[0] = turn % 3 === 0 ? 'miss' : 'perfect';
      r.pilots[1] = turn % 3 === 0 ? 'perfect' : 'miss';
      const { rally } = r.court();
      r.run(20_000, () => r.court().rally !== rally);
      turn += 1;
    }
    r.run(1500);
    expect(turn).toBeLessThanOrEqual(13);
    expect(r.court().score[0]).toBe(7);
    for (const g of r.games) {
      expect(g.view().score).toEqual(r.court().score);
      expect(g.view().phase).toBe('over');
    }
    const scored = r.events.map((list) => list.flatMap((e) => (e.t === 'score' ? [e.seat] : [])));
    expect(scored[0]).toEqual(scored[1]);
    expect(scored[0]).toHaveLength(turn);
    expect(r.events.map((list) => list.filter((e) => e.t === 'over').length)).toEqual([1, 1]);
  });

  it('never take back a return: a slip only ever comes from the phone that had the pearl', () => {
    const r = rig({ delay: 150, jitter: 60 });
    r.run(15_000);
    r.pilots[1] = 'miss';
    r.run(20_000, () => r.court().rally === 2);
    expect(r.court().score).toEqual([1, 0]);
    expect(r.court().last?.seat).toBe(1);
  });

  it('serve the same rally again after a pause, once, with a count and no point', () => {
    const r = rig({ delay: 60 });
    r.run(6000);
    r.pause(true);
    r.run(500);
    expect(r.games.map((g) => g.holding)).toEqual(['frozen', 'frozen']);
    expect(r.games[0].view().pearl).not.toBeNull();
    r.pause(false);
    r.run(200);
    expect(r.court()).toMatchObject({ serveNo: 2, rally: 1, score: [0, 0] });
    expect(r.games.map((g) => g.view().count)).toEqual([3, 3]);
    r.run(8000);
    expect(r.court()).toMatchObject({ serveNo: 2, rally: 1 });
    expect(r.games[0].view().n).toBeGreaterThan(1);
  });

  it('stop for a hold and go on after it', () => {
    const r = rig({ delay: 60 });
    r.run(5000);
    r.input(1, { k: 'hold', serveNo: 1 });
    r.run(5000);
    expect(r.court()).toMatchObject({ heldBy: 1, serveNo: 2 });
    const [still] = r.games.map((g) => g.view().pearl);
    expect(still).not.toBeNull();
    r.input(1, { k: 'resume', serveNo: 2 });
    r.run(9000);
    expect(r.court()).toMatchObject({ heldBy: null, serveNo: 3, score: [0, 0] });
    expect(r.games[1].view().n).toBeGreaterThan(1);
  });

  it('serve again when a hand-over is lost', () => {
    const r = rig({ delay: 60 });
    r.lose((m) => m.k === 'leg');
    r.run(8000, () => r.court().serveNo > 1);
    r.lose(null);
    expect(r.court()).toMatchObject({ serveNo: 2, rally: 1, score: [0, 0] });
    r.run(8000);
    expect(r.court().serveNo).toBe(2);
    expect(r.games[0].view().n).toBeGreaterThan(1);
  });

  it('let a phone that was reloaded back into the match', () => {
    const r = rig({ delay: 60 });
    r.run(6000);
    r.games[1] = new LiveGame({
      mode: 'live', seed: 42, seat: 1, widths: [96, 60],
      io: { now: () => 6000, latency: () => 60, send: (input) => (r.input(1, input), true), post: () => undefined },
    });
    r.games[1].court(r.court());
    expect(r.court()).toMatchObject({ serveNo: 2, score: [0, 0] });
    expect(r.games[0].holding).toBe('waiting');
  });

  it('tell each other where the otter is, at most fifteen times a second', () => {
    const r = rig({ delay: 40 });
    r.run(10_000);
    const paddles = r.sent.filter((m) => m.k === 'p').length;
    expect(paddles).toBeGreaterThan(20);
    expect(paddles).toBeLessThanOrEqual(2 * 15 * 10 + 4);
    expect(r.games[1].view().paddles[0].width).toBe(96);
    expect(LIVE.keepAliveMs / STEP_MS).toBeCloseTo(HZ, 6);
  });

  it('keep it up together: the count agrees and the first slip ends it', () => {
    const r = rig({ mode: 'rally-live', delay: 100 });
    r.run(60_000, () => r.games[0].view().n >= 12);
    r.pilots[0] = r.pilots[1] = 'miss';
    r.run(6000);
    const result = courtResult('rally-live')(r.court());
    expect(result?.longest).toBeGreaterThanOrEqual(12);
    expect(r.games.map((g) => g.view().n)).toEqual([result?.longest, result?.longest]);
    expect(r.events[0].some((e) => e.t === 'score')).toBe(false);
  });
});
