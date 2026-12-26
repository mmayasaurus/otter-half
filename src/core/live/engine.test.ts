import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LiveEngine, type LiveEngineOptions, type LiveTickContext, type LiveView } from './engine';
import { createFakeHub, type FakeHub } from './testkit';

// A tiny game: each player taps to score; the round is over after 10 s of play.
interface Race {
  taps: Record<string, number>;
  ticks: number;
}
type Tap = { tap: 1 };
type Result = { winner: string | null };

const ROUND_MS = 10_000;

type Engine = LiveEngine<Race, Tap, Result>;
type Extra = Partial<LiveEngineOptions<Race, Tap, Result>>;

let hub: FakeHub;
const engines: Engine[] = [];

function make(me: string, partner: string | null, extra: Extra = {}): Engine {
  const engine = new LiveEngine<Race, Tap, Result>({
    me,
    partner,
    transport: hub.transport(me),
    now: () => Date.now(),
    localNow: () => Date.now(),
    init: ({ players }) => ({ taps: Object.fromEntries(players.map((p) => [p, 0])), ticks: 0 }),
    reduce: (s, _input, ctx) => ({ ...s, taps: { ...s.taps, [ctx.from]: (s.taps[ctx.from] ?? 0) + 1 } }),
    result: (s, ctx) => {
      if (ctx.elapsed < ROUND_MS) return null;
      const [first, second] = Object.entries(s.taps).sort((x, y) => y[1] - x[1]);
      return { winner: second && second[1] === first[1] ? null : first[0] };
    },
    ...extra,
  });
  engines.push(engine);
  return engine;
}

const run = (ms: number): void => {
  vi.advanceTimersByTime(ms);
};

function pair(extraA: Extra = {}, extraB: Extra = {}): { a: Engine; b: Engine } {
  const a = make('amy', 'bo', extraA);
  const b = make('bo', 'amy', extraB);
  a.start();
  b.start();
  run(50);
  return { a, b };
}

function playing(extraA: Extra = {}, extraB: Extra = {}): { a: Engine; b: Engine } {
  const { a, b } = pair(extraA, extraB);
  a.setReady(true);
  b.setReady(true);
  run(3200);
  expect(a.getView().phase).toBe('playing');
  expect(b.getView().phase).toBe('playing');
  return { a, b };
}

const view = (e: Engine): LiveView<Race, Result> => e.getView();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_700_000_000_000);
  hub = createFakeHub();
});

afterEach(() => {
  for (const e of engines.splice(0)) e.stop();
  vi.useRealTimers();
});

describe('LiveEngine — joining and the lobby', () => {
  it('starts idle, then both phones land in the lobby with the lowest id hosting', () => {
    const a = make('amy', 'bo');
    const b = make('bo', 'amy');
    expect(view(a).phase).toBe('idle');
    a.start();
    b.start();
    run(50);
    expect(view(a)).toMatchObject({ phase: 'lobby', isHost: true, hostId: 'amy', partnerConnected: true });
    expect(view(b)).toMatchObject({ phase: 'lobby', isHost: false, hostId: 'amy', partnerConnected: true });
    expect(view(a).state).toBeNull();
  });

  it('alone: becomes host after the election window; a later joiner adopts it', () => {
    const a = make('bo', 'amy');
    a.start();
    run(100);
    expect(view(a).phase).toBe('idle');
    run(800);
    expect(view(a)).toMatchObject({ phase: 'lobby', isHost: true, partnerConnected: false });
    const b = make('amy', 'bo');
    b.start();
    run(50);
    expect(view(b)).toMatchObject({ phase: 'lobby', isHost: false, hostId: 'bo', partnerConnected: true });
    expect(view(a)).toMatchObject({ isHost: true, partnerConnected: true });
  });

  it('not paired yet: straight to a lobby of one', () => {
    const a = make('amy', null);
    a.start();
    expect(view(a)).toMatchObject({ phase: 'lobby', isHost: true, partnerConnected: false, players: ['amy'] });
  });

  it('ready flags travel both ways and the host starts the countdown once both are ready', () => {
    const { a, b } = pair();
    b.setReady(true);
    run(20);
    expect(view(b).ready).toBe(true);
    expect(view(a)).toMatchObject({ ready: false, partnerReady: true, phase: 'lobby' });
    b.setReady(false);
    run(20);
    expect(view(a).partnerReady).toBe(false);
    b.setReady(true);
    a.setReady(true);
    run(20);
    expect(view(b).phase).toBe('countdown');
    expect(view(a).phase).toBe('countdown');
    expect(view(a).startAt).toBe(view(b).startAt);
    expect(view(a).startAt! - Date.now()).toBeGreaterThan(2900);
    expect(view(a).state).toEqual({ taps: { amy: 0, bo: 0 }, ticks: 0 });
    expect(view(b).state).toEqual({ taps: { amy: 0, bo: 0 }, ticks: 0 });
    expect(view(a).players).toEqual(['amy', 'bo']);
    expect(view(a).ready).toBe(false);
  });

  it('with autoStart off, nothing starts until start() — from either phone', () => {
    const { a, b } = pair({ autoStart: false }, { autoStart: false });
    a.setReady(true);
    b.setReady(true);
    run(100);
    expect(view(a).phase).toBe('lobby');
    b.startRound();
    run(30);
    expect(view(a).phase).toBe('countdown');
    expect(view(b).phase).toBe('countdown');
  });

  it('start() without a ready partner waits; without a partner it does nothing', () => {
    const { a, b } = pair({ autoStart: false }, { autoStart: false });
    a.startRound();
    run(30);
    expect(view(a)).toMatchObject({ phase: 'lobby', ready: true });
    expect(view(b).partnerReady).toBe(true);
    b.setReady(true);
    run(30);
    expect(view(a).phase).toBe('lobby');
    a.startRound();
    run(30);
    expect(view(b).phase).toBe('countdown');

    const lonely = make('zed', 'yan');
    lonely.start();
    run(1000);
    lonely.startRound();
    expect(view(lonely).phase).toBe('lobby');
  });
});

describe('LiveEngine — countdown and play', () => {
  it('both phones enter playing at the same server time', () => {
    const { a, b } = pair();
    a.setReady(true);
    b.setReady(true);
    run(20);
    const startAt = view(a).startAt!;
    run(startAt - Date.now() - 1);
    expect(view(a).phase).toBe('countdown');
    expect(view(b).phase).toBe('countdown');
    run(1);
    expect(view(a).phase).toBe('playing');
    expect(view(b).phase).toBe('playing');
  });

  it('inputs are ignored before the start', () => {
    const { a, b } = pair();
    a.setReady(true);
    b.setReady(true);
    run(500);
    expect(a.send({ tap: 1 })).toBe(false);
    expect(b.send({ tap: 1 })).toBe(false);
    run(3000);
    expect(view(a).state!.taps).toEqual({ amy: 0, bo: 0 });
  });

  it('host inputs apply at once; guest inputs are relayed, applied by the host and come back in a snapshot', () => {
    const { a, b } = playing();
    expect(a.send({ tap: 1 })).toBe(true);
    expect(view(a).state!.taps.amy).toBe(1);
    expect(b.send({ tap: 1 })).toBe(true);
    expect(b.send({ tap: 1 })).toBe(true);
    // No prediction configured: the guest waits for the host.
    expect(view(b).state!.taps.bo).toBe(0);
    run(150);
    expect(view(a).state!.taps).toEqual({ amy: 1, bo: 2 });
    expect(view(b).state!.taps).toEqual({ amy: 1, bo: 2 });
  });

  it('with prediction the guest sees its own input immediately and never double-counts it', () => {
    const { a, b } = playing({}, { predict: true });
    hub.setLatency(120);
    b.send({ tap: 1 });
    b.send({ tap: 1 });
    expect(view(b).state!.taps.bo).toBe(2);
    run(60);
    b.send({ tap: 1 });
    expect(view(b).state!.taps.bo).toBe(3);
    for (let i = 0; i < 20; i++) {
      run(40);
      expect(view(b).state!.taps.bo).toBe(3);
    }
    expect(view(a).state!.taps.bo).toBe(3);
  });

  it('snapshots are throttled (latest wins) and sequence numbered', () => {
    const { a, b } = playing({ snapshotHz: 10 });
    const before = hub.sentBy('amy').filter((m) => (m as { t: string }).t === 's').length;
    for (let i = 0; i < 100; i++) {
      a.send({ tap: 1 });
      run(5);
    }
    run(200);
    const snaps = hub.sentBy('amy').filter((m) => (m as { t: string }).t === 's') as Array<{ q: number; x: string }>;
    const sentNow = snaps.length - before;
    expect(sentNow).toBeGreaterThanOrEqual(5);
    expect(sentNow).toBeLessThanOrEqual(9); // 500 ms of taps at 10 Hz, plus the tail
    const stream = snaps[snaps.length - 1].x;
    const qs = snaps.filter((s) => s.x === stream).map((s) => s.q);
    expect(qs).toEqual(qs.map((_, i) => i + 1));
    expect(view(b).state!.taps.amy).toBe(100);
  });

  it('a late, out-of-order snapshot never rolls the guest back', () => {
    const { a, b } = playing();
    a.send({ tap: 1 });
    run(150);
    const old = hub.sentBy('amy').filter((m) => (m as { t: string }).t === 's').pop() as { q: number };
    a.send({ tap: 1 });
    run(150);
    expect(view(b).state!.taps.amy).toBe(2);
    // Replay the older frame straight into the guest.
    hub.transport('amy').send(old);
    run(10);
    expect(view(b).state!.taps.amy).toBe(2);
  });

  it('guest inputs are rate limited but none are lost', () => {
    const { a, b } = playing({}, { inputHz: 10 });
    for (let i = 0; i < 40; i++) b.send({ tap: 1 });
    run(30);
    const inputMsgs = hub.sentBy('bo').filter((m) => (m as { t: string }).t === 'i').length;
    expect(inputMsgs).toBeLessThanOrEqual(6);
    run(1000);
    expect(view(a).state!.taps.bo).toBe(40);
    expect(view(b).state!.taps.bo).toBe(40);
  });

  it('runs a fixed host tick on the play clock', () => {
    const tick = vi.fn((s: Race, _ctx: LiveTickContext) => ({ ...s, ticks: s.ticks + 1 }));
    const { a, b } = playing({ tick, tickHz: 20 }, { tick, tickHz: 20 });
    const base = view(a).state!.ticks;
    run(1000);
    expect(view(a).state!.ticks - base).toBeGreaterThanOrEqual(19);
    expect(view(a).state!.ticks - base).toBeLessThanOrEqual(21);
    const ctx = tick.mock.calls[tick.mock.calls.length - 1][1];
    expect(ctx.dt).toBe(50);
    expect(ctx.elapsed % 50).toBe(0);
    run(200);
    expect(view(b).state!.ticks).toBeGreaterThan(base + 15);
    // Only the host simulates.
    expect(view(b).isHost).toBe(false);
  });

  it('setState is host-only', () => {
    const warn = vi.fn();
    const { a, b } = playing({}, { warn });
    b.setState({ taps: { amy: 0, bo: 999 }, ticks: 0 });
    run(100);
    expect(view(a).state!.taps.bo).toBe(0);
    expect(warn).toHaveBeenCalled();
    a.setState((s) => ({ ...s, taps: { ...s.taps, amy: 5 } }));
    run(150);
    expect(view(b).state!.taps.amy).toBe(5);
  });
});

describe('LiveEngine — ending and rematch', () => {
  it('ends automatically from result() after the round length, with the same result on both phones', () => {
    const { a, b } = playing();
    a.send({ tap: 1 });
    b.send({ tap: 1 });
    b.send({ tap: 1 });
    run(ROUND_MS + 200);
    expect(view(a)).toMatchObject({ phase: 'ended', result: { winner: 'bo' }, endReason: 'finished' });
    expect(view(b)).toMatchObject({ phase: 'ended', result: { winner: 'bo' }, endReason: 'finished' });
    expect(view(b).state!.taps).toEqual({ amy: 1, bo: 2 });
    expect(a.elapsed()).toBeGreaterThanOrEqual(ROUND_MS);
    const frozen = a.elapsed();
    run(5000);
    expect(a.elapsed()).toBe(frozen);
    expect(b.elapsed()).toBe(frozen);
  });

  it('end() from the guest is relayed; reset() returns both to a clean lobby and a second round works', () => {
    const { a, b } = playing();
    b.end({ winner: null });
    run(50);
    expect(view(a)).toMatchObject({ phase: 'ended', result: { winner: null } });
    expect(view(b).phase).toBe('ended');
    b.reset();
    run(50);
    expect(view(a)).toMatchObject({ phase: 'lobby', state: null, result: null, ready: false, partnerReady: false, round: 1 });
    expect(view(b)).toMatchObject({ phase: 'lobby', state: null, ready: false });
    // Heartbeats carrying last round's ready stamps must not restart the game.
    run(3000);
    expect(view(a).phase).toBe('lobby');
    a.setReady(true);
    b.setReady(true);
    run(3200);
    expect(view(a)).toMatchObject({ phase: 'playing', round: 2 });
    expect(view(b).state).toEqual({ taps: { amy: 0, bo: 0 }, ticks: 0 });
    b.send({ tap: 1 });
    run(150);
    expect(view(a).state!.taps.bo).toBe(1);
  });
});

describe('LiveEngine — drops, pauses and reconnects', () => {
  it('pauses with "reconnecting" when the partner leaves, freezes the play clock, and resumes when they return', () => {
    const { a, b } = playing();
    run(2000);
    hub.setUp('bo', false);
    b.setOnline(false);
    run(4000);
    expect(view(a)).toMatchObject({ paused: true, reconnecting: true, waitingFor: 'partner', partnerConnected: false });
    expect(view(b)).toMatchObject({ paused: true, reconnecting: true, waitingFor: 'me' });
    expect(view(a).dropDeadline).not.toBeNull();
    expect(a.send({ tap: 1 })).toBe(false);
    const frozenA = a.elapsed();
    run(2000);
    expect(a.elapsed()).toBe(frozenA);
    hub.setUp('bo', true);
    b.setOnline(true);
    run(100);
    expect(view(a)).toMatchObject({ paused: false, reconnecting: false, dropDeadline: null, partnerConnected: true, phase: 'playing' });
    expect(view(b)).toMatchObject({ paused: false, phase: 'playing' });
    expect(Math.abs(a.elapsed() - b.elapsed())).toBeLessThan(5);
    expect(a.elapsed()).toBeLessThan(frozenA + 200);
    expect(a.send({ tap: 1 })).toBe(true);
  });

  it('a "bye" (page closed, tab hidden) pauses the other phone immediately', () => {
    const { a, b } = playing();
    b.setVisible(false);
    run(20);
    expect(view(a)).toMatchObject({ paused: true, reconnecting: true });
    expect(view(b)).toMatchObject({ paused: true, reconnecting: false });
    b.setVisible(true);
    run(50);
    expect(view(a).paused).toBe(false);
    expect(view(b).paused).toBe(false);
  });

  it('a host whose screen goes dark pauses the guest at once, with a reason, and catches up at once on return', () => {
    const { a, b } = playing();
    const [host, guest] = view(a).isHost ? [a, b] : [b, a];
    host.setVisible(false);
    run(20);
    expect(view(guest)).toMatchObject({ paused: true, reconnecting: true, waitingFor: 'partner', partnerConnected: false });
    expect(view(guest).dropDeadline).not.toBeNull();
    host.setVisible(true);
    run(20);
    expect(view(guest)).toMatchObject({ paused: false, partnerConnected: true });
    expect(view(host)).toMatchObject({ paused: false, partnerConnected: true });
  });

  it('a blip only one phone noticed heals without waiting for a heartbeat, and loses no input', () => {
    const { a, b } = playing({}, { predict: true });
    expect(view(a).isHost).toBe(true);
    // The host drops for less than the peer timeout: the guest never notices and keeps tapping.
    hub.setUp('amy', false);
    a.setOnline(false);
    run(300);
    expect(view(a)).toMatchObject({ paused: true, waitingFor: 'me' });
    b.send({ tap: 1 });
    b.send({ tap: 1 });
    run(300);
    expect(view(a).state!.taps.bo).toBe(0);
    hub.setUp('amy', true);
    a.setOnline(true);
    run(60);
    expect(view(a)).toMatchObject({ paused: false, partnerConnected: true });
    b.send({ tap: 1 });
    run(300);
    expect(view(a).state!.taps.bo).toBe(3);
    expect(view(b).state!.taps.bo).toBe(3);
  });

  it('inputs the guest made right before dropping are re-sent on reconnect, exactly once', () => {
    const { a, b } = playing({}, { predict: true });
    hub.setUp('bo', false);
    b.send({ tap: 1 });
    b.send({ tap: 1 });
    run(300);
    expect(view(a).state!.taps.bo).toBe(0);
    b.setOnline(false);
    hub.setUp('bo', true);
    b.setOnline(true);
    run(300);
    expect(view(a).state!.taps.bo).toBe(2);
    expect(view(b).state!.taps.bo).toBe(2);
  });

  it('a guest that reloads rejoins the round with a full snapshot', () => {
    const { a, b } = playing();
    a.send({ tap: 1 });
    b.send({ tap: 1 });
    run(200);
    b.stop();
    run(20);
    expect(view(a)).toMatchObject({ paused: true, reconnecting: true, isHost: true });
    run(1500);
    const b2 = make('bo', 'amy');
    b2.start();
    run(100);
    expect(view(b2)).toMatchObject({ phase: 'playing', isHost: false, paused: false });
    expect(view(b2).state!.taps).toEqual({ amy: 1, bo: 1 });
    expect(view(a)).toMatchObject({ paused: false, isHost: true, partnerConnected: true });
    expect(Math.abs(a.elapsed() - b2.elapsed())).toBeLessThan(5);
    b2.send({ tap: 1 });
    run(150);
    expect(view(a).state!.taps.bo).toBe(2);
  });

  it('a host that reloads hands the round to the guest, which kept the state', () => {
    const { a, b } = playing();
    a.send({ tap: 1 });
    a.send({ tap: 1 });
    b.send({ tap: 1 });
    run(200);
    const before = b.elapsed();
    a.stop();
    run(1000);
    expect(view(b)).toMatchObject({ paused: true, isHost: false });
    const a2 = make('amy', 'bo');
    a2.start();
    run(100);
    expect(view(b)).toMatchObject({ phase: 'playing', isHost: true, hostId: 'bo', paused: false });
    expect(view(a2)).toMatchObject({ phase: 'playing', isHost: false, hostId: 'bo' });
    expect(view(a2).state!.taps).toEqual({ amy: 2, bo: 1 });
    // The second the host was away is not played time.
    expect(b.elapsed() - before).toBeLessThan(200);
    a2.send({ tap: 1 });
    run(150);
    expect(view(b).state!.taps).toEqual({ amy: 3, bo: 1 });
    // The new host now ends the round on time.
    run(ROUND_MS);
    expect(view(b).phase).toBe('ended');
    expect(view(a2)).toMatchObject({ phase: 'ended', result: { winner: 'amy' } });
  });

  it('a drop during the countdown restarts the countdown when the partner is back', () => {
    const { a, b } = pair();
    a.setReady(true);
    b.setReady(true);
    run(1000);
    const firstStart = view(a).startAt!;
    b.setVisible(false);
    run(5000);
    expect(view(a)).toMatchObject({ phase: 'countdown', paused: true });
    b.setVisible(true);
    run(50);
    expect(view(a)).toMatchObject({ phase: 'countdown', paused: false });
    expect(view(a).startAt!).toBeGreaterThan(firstStart + 4000);
    expect(view(b).startAt).toBe(view(a).startAt);
    run(3100);
    expect(view(a).phase).toBe('playing');
    expect(view(b).phase).toBe('playing');
    expect(a.elapsed()).toBeLessThan(200);
  });

  it('after the timeout the survivor carries on solo (default policy) — as host, whoever it was', () => {
    const { a, b } = playing({}, { dropTimeoutMs: 5000 });
    a.send({ tap: 1 });
    b.send({ tap: 1 });
    run(200);
    a.stop();
    run(4000);
    expect(view(b)).toMatchObject({ paused: true, solo: false });
    run(1500);
    expect(view(b)).toMatchObject({ phase: 'playing', solo: true, isHost: true, paused: false, reconnecting: false });
    expect(view(b).state!.taps).toEqual({ amy: 1, bo: 1 });
    expect(b.send({ tap: 1 })).toBe(true);
    expect(view(b).state!.taps.bo).toBe(2);
    run(ROUND_MS);
    expect(view(b)).toMatchObject({ phase: 'ended', result: { winner: 'bo' } });
  });

  it('continueSolo() skips the wait', () => {
    const { a, b } = playing();
    b.stop();
    run(500);
    expect(view(a).paused).toBe(true);
    a.continueSolo();
    expect(view(a)).toMatchObject({ phase: 'playing', solo: true, paused: false });
  });

  it("with onDrop: 'end' the round ends with reason 'partner-left'", () => {
    const { a, b } = playing({ onDrop: 'end', dropTimeoutMs: 3000 }, { onDrop: 'end', dropTimeoutMs: 3000 });
    b.stop();
    run(3500);
    expect(view(a)).toMatchObject({ phase: 'ended', endReason: 'partner-left', result: null, paused: false });
  });

  it('the partner who comes back after a solo take-over waits in the lobby and sees the other is busy', () => {
    const { a, b } = playing({ dropTimeoutMs: 3000 }, { dropTimeoutMs: 3000 });
    b.stop();
    run(3500);
    expect(view(a)).toMatchObject({ solo: true, phase: 'playing' });
    const b2 = make('bo', 'amy');
    b2.start();
    run(100);
    expect(view(b2)).toMatchObject({ phase: 'lobby', partnerBusy: true, partnerConnected: true, state: null });
    expect(view(a)).toMatchObject({ phase: 'playing', solo: true, paused: false, partnerConnected: true });
    // Once the solo round is over and reset, the two share a lobby again.
    run(ROUND_MS);
    expect(view(a).phase).toBe('ended');
    expect(view(b2)).toMatchObject({ phase: 'lobby', partnerBusy: false });
    a.reset();
    run(50);
    a.setReady(true);
    b2.setReady(true);
    run(3200);
    expect(view(a)).toMatchObject({ phase: 'playing', solo: false });
    expect(view(b2)).toMatchObject({ phase: 'playing', solo: false });
  });

  it('both phones cut off from each other each carry on solo; when they meet again nobody loses their result screen', () => {
    const { a, b } = playing({ dropTimeoutMs: 2000 }, { dropTimeoutMs: 2000 });
    hub.setUp('amy', false);
    hub.setUp('bo', false);
    run(6500);
    expect(view(a)).toMatchObject({ solo: true, isHost: true, phase: 'playing' });
    expect(view(b)).toMatchObject({ solo: true, isHost: true, phase: 'playing' });
    a.send({ tap: 1 });
    run(ROUND_MS);
    expect(view(a).phase).toBe('ended');
    expect(view(b).phase).toBe('ended');
    hub.setUp('amy', true);
    hub.setUp('bo', true);
    run(2500);
    expect(view(a)).toMatchObject({ phase: 'ended', result: { winner: 'amy' } });
    expect(view(b).phase).toBe('ended');
    a.reset();
    b.reset();
    run(1500);
    expect(view(a).phase).toBe('lobby');
    expect(view(b).phase).toBe('lobby');
    expect(view(a).hostId).toBe(view(b).hostId);
    expect([view(a).isHost, view(b).isHost].filter(Boolean)).toHaveLength(1);
  });
});

describe('LiveEngine — solo', () => {
  it('startRound({ solo: true }) plays the same game alone, with nothing sent to the partner', () => {
    const a = make('amy', 'bo');
    a.start();
    run(900);
    a.startRound({ solo: true });
    expect(view(a)).toMatchObject({ phase: 'countdown', solo: true, players: ['amy'] });
    run(3100);
    expect(view(a).phase).toBe('playing');
    a.send({ tap: 1 });
    expect(view(a).state!.taps).toEqual({ amy: 1 });
    expect(hub.sentBy('amy').some((m) => (m as { t: string }).t === 's')).toBe(false);
    run(ROUND_MS);
    expect(view(a)).toMatchObject({ phase: 'ended', result: { winner: 'amy' } });
  });

  it('the forced solo option never touches the channel', () => {
    const a = make('amy', 'bo', { solo: true });
    a.start();
    expect(view(a)).toMatchObject({ phase: 'lobby', isHost: true, solo: true });
    a.startRound();
    run(3100);
    a.send({ tap: 1 });
    expect(view(a)).toMatchObject({ phase: 'playing', solo: true });
    expect(hub.sentBy('amy')).toHaveLength(0);
    a.stop();
    expect(hub.sentBy('amy')).toHaveLength(0);
  });

  it('a guest can split off to play solo while the other waits in the lobby', () => {
    const { a, b } = pair();
    b.startRound({ solo: true });
    run(50);
    expect(view(b)).toMatchObject({ phase: 'countdown', solo: true, isHost: true });
    expect(view(a)).toMatchObject({ phase: 'lobby', partnerBusy: true, isHost: false });
    a.setReady(true);
    run(3500);
    expect(view(b)).toMatchObject({ phase: 'playing', solo: true });
    expect(view(a).phase).toBe('lobby');
  });

  it('a solo round pauses while the page is hidden', () => {
    const a = make('amy', null);
    a.start();
    a.startRound({ solo: true });
    run(3100);
    run(1000);
    a.setVisible(false);
    const frozen = a.elapsed();
    expect(view(a)).toMatchObject({ paused: true, reconnecting: false });
    run(60_000);
    expect(a.elapsed()).toBe(frozen);
    expect(view(a).phase).toBe('playing');
    a.setVisible(true);
    expect(view(a).paused).toBe(false);
    run(500);
    expect(a.elapsed()).toBeGreaterThanOrEqual(frozen + 450);
    expect(a.elapsed()).toBeLessThanOrEqual(frozen + 550);
  });
});

describe('LiveEngine — awkward arrivals', () => {
  it('a mount, unmount, mount in quick succession (React StrictMode) still ends in one shared lobby', () => {
    const b = make('bo', 'amy');
    b.start();
    run(1000);
    const a1 = make('amy', 'bo');
    a1.start();
    a1.stop();
    const a2 = make('amy', 'bo');
    a2.start();
    run(100);
    expect(view(a2)).toMatchObject({ phase: 'lobby', partnerConnected: true });
    expect(view(b)).toMatchObject({ phase: 'lobby', partnerConnected: true });
    expect(view(a2).hostId).toBe(view(b).hostId);
    a2.setReady(true);
    b.setReady(true);
    run(3200);
    expect(view(a2).phase).toBe('playing');
    expect(view(b).phase).toBe('playing');
  });

  it('a partner who joins the Raft later is picked up without a restart', () => {
    const a = make('amy', null);
    a.start();
    expect(view(a)).toMatchObject({ phase: 'lobby', players: ['amy'] });
    const b = make('bo', 'amy');
    b.start();
    a.setPartner('bo');
    run(1200);
    expect(view(a)).toMatchObject({ partnerConnected: true, players: ['amy', 'bo'] });
    expect(view(b)).toMatchObject({ phase: 'lobby', partnerConnected: true, hostId: 'amy' });
  });

  it('messages from anyone but my partner are ignored', () => {
    const a = make('amy', 'bo');
    a.start();
    run(1000);
    const stranger = hub.transport('mallory');
    stranger.send({ t: 'hi', i: 'zz', c: [99, 'mallory', 'zz', 1], r: 0, q: 0 });
    run(50);
    expect(view(a)).toMatchObject({ isHost: true, partnerConnected: false });
  });

  it('garbage on the channel is ignored', () => {
    const { a, b } = playing();
    const raw = hub.transport('bo');
    for (const junk of [null, 42, 'hi', [], { t: 'nope' }, { t: 's', x: 5, q: 'x' }, { t: 'i', x: 'bad', n: 1, d: [{ tap: 1 }] }, { t: 'i', d: 'x' }, { t: 'hi' }]) {
      raw.send(junk);
    }
    run(100);
    expect(view(a)).toMatchObject({ phase: 'playing', isHost: true });
    expect(view(a).state!.taps).toEqual({ amy: 0, bo: 0 });
    expect(view(b).phase).toBe('playing');
  });

  it('the guest keeps its prediction when a snapshot arrives that has not seen its input yet', () => {
    const { a, b } = playing({}, { predict: true });
    hub.setLatency(200);
    b.send({ tap: 1 });
    run(10);
    a.send({ tap: 1 }); // the host's snapshot for this leaves before the guest's input arrives
    run(250);
    expect(view(b).state!.taps).toEqual({ amy: 1, bo: 1 });
    run(500);
    expect(view(b).state!.taps).toEqual({ amy: 1, bo: 1 });
    expect(view(a).state!.taps).toEqual({ amy: 1, bo: 1 });
  });

  it('the guest can send the moment its own countdown ends, even if the host is a few ms behind', () => {
    const { a, b } = pair();
    a.setReady(true);
    b.setReady(true);
    run(20);
    hub.setLatency(30);
    run(view(b).startAt! - Date.now());
    expect(view(b).phase).toBe('playing');
    expect(b.send({ tap: 1 })).toBe(true);
    run(300);
    expect(view(a).state!.taps.bo).toBe(1);
  });
});

describe('LiveEngine — housekeeping', () => {
  it('measures latency with ping / pong', () => {
    const { a, b } = pair();
    hub.setLatency(40);
    run(9000);
    expect(view(a).latencyMs).toBeGreaterThanOrEqual(35);
    expect(view(a).latencyMs).toBeLessThanOrEqual(45);
    expect(view(b).latencyMs).toBeGreaterThanOrEqual(35);
  });

  it('notifies subscribers only when the view changes, and keeps the view identity otherwise', () => {
    const { a } = pair();
    run(5000); // let the first latency measurement land
    const seen = vi.fn();
    const off = a.subscribe(seen);
    const v1 = a.getView();
    run(20_000); // heartbeats and pings only
    expect(a.getView()).toBe(v1);
    expect(seen).not.toHaveBeenCalled();
    a.setReady(true);
    expect(seen).toHaveBeenCalledTimes(1);
    off();
    a.setReady(false);
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('stop() says goodbye, stops every timer and goes quiet', () => {
    const { a, b } = playing();
    a.stop();
    run(10);
    expect(view(b).partnerConnected).toBe(false);
    const sent = hub.sentBy('amy').length;
    run(20_000);
    expect(hub.sentBy('amy')).toHaveLength(sent);
    b.stop();
    run(1); // the fake channel's own delivery timer
    expect(vi.getTimerCount()).toBe(0);
  });

  it('idle traffic stays tiny: about one small message a second each way', () => {
    pair();
    const before = hub.delivered.length;
    run(10_000);
    const msgs = hub.delivered.slice(before);
    expect(msgs.length).toBeLessThanOrEqual(36); // heartbeats plus a ping and pong every 4 s
    const bytes = msgs.reduce((n, m) => n + JSON.stringify(m.msg).length, 0);
    expect(bytes / 10).toBeLessThan(600); // bytes per second, both directions together
  });

  it('warns about oversized snapshots and refuses ones the channel would drop', () => {
    const warn = vi.fn();
    const big = (n: number): Race => ({ taps: { amy: 0, bo: 0 }, ticks: 0, ...{ blob: 'x'.repeat(n) } });
    const { a, b } = playing({ warn });
    a.setState(big(5000));
    run(200);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('keep live state under'));
    expect((view(b).state as Race & { blob: string }).blob.length).toBe(5000);
    a.setState(big(20_000));
    run(200);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('not sent'));
    expect((view(b).state as Race & { blob: string }).blob.length).toBe(5000);
  });
});

describe('LiveEngine — nobody is left stranded', () => {
  it('the guest can go back to the lobby after a round when the host has already left', () => {
    const { a, b } = playing();
    run(ROUND_MS + 200);
    expect(view(b)).toMatchObject({ phase: 'ended', isHost: false });
    a.stop();
    run(100);
    b.reset();
    run(50);
    expect(view(b)).toMatchObject({ phase: 'lobby', isHost: true, state: null, result: null, partnerConnected: false });
    // … and when the partner comes back, the two of them can play again.
    const a2 = make('amy', 'bo');
    a2.start();
    run(100);
    a2.setReady(true);
    b.setReady(true);
    run(3200);
    expect(view(a2).phase).toBe('playing');
    expect(view(b)).toMatchObject({ phase: 'playing', solo: false });
  });

  it('asking for the lobby is remembered: the host may be gone without anyone knowing yet, or miss the message', () => {
    const { a, b } = playing();
    run(ROUND_MS + 200);
    hub.setUp('amy', false); // vanished without a goodbye
    b.reset();
    run(100);
    expect(view(b).phase).toBe('ended');
    run(4000);
    expect(view(b)).toMatchObject({ phase: 'lobby', isHost: true, partnerConnected: false });
    hub.setUp('amy', true);
    run(1500);
    expect(view(a).isHost).toBe(false);
    expect(view(a).phase).toBe('lobby');

    // A lost message to a host who is still there is simply asked again.
    a.setReady(true);
    b.setReady(true);
    run(3200 + ROUND_MS + 200);
    expect(view(a).phase).toBe('ended');
    hub.dropWhen((m) => (m as { t: string }).t === 'rq');
    a.reset();
    run(100);
    hub.dropWhen(null);
    run(1500);
    expect(view(a)).toMatchObject({ phase: 'lobby', isHost: false });
    expect(view(b)).toMatchObject({ phase: 'lobby', isHost: true });
  });

  it('a partner who says hello and vanishes before hosting does not leave me waiting for ever', () => {
    const b = make('bo', 'amy');
    b.start();
    hub.transport('amy').send({ t: 'hi', i: 'gone', c: [0, null, null, 0], r: -1, q: 0, n: 1 });
    run(20);
    expect(view(b)).toMatchObject({ phase: 'idle', isHost: false });
    run(5000);
    expect(view(b)).toMatchObject({ phase: 'lobby', isHost: true, partnerConnected: false });
    b.startRound({ solo: true });
    run(3100);
    expect(view(b)).toMatchObject({ phase: 'playing', solo: true });
  });

  it('a session opened in the background does not pretend to be there', () => {
    const a = make('amy', 'bo');
    a.start();
    run(1000);
    const b = make('bo', 'amy');
    b.setVisible(false);
    b.start();
    run(100);
    expect(view(a).partnerConnected).toBe(false);
    b.setVisible(true);
    run(50);
    expect(view(a).partnerConnected).toBe(true);
    expect(view(b)).toMatchObject({ phase: 'lobby', partnerConnected: true });
  });
});

describe('LiveEngine — when an input was made', () => {
  const stamped = (log: Array<{ from: string; at: number; elapsed: number }>): Extra['reduce'] => (s, _input, ctx) => {
    log.push({ from: ctx.from, at: ctx.at, elapsed: ctx.elapsed });
    return { ...s, taps: { ...s.taps, [ctx.from]: s.taps[ctx.from] + 1 } };
  };

  it('inputs that arrive bunched together keep the moment they were made', () => {
    const log: Array<{ from: string; at: number; elapsed: number }> = [];
    const { b } = playing({ reduce: stamped(log) });
    hub.setLatency(200);
    const first = b.elapsed();
    b.send({ tap: 1 });
    run(100);
    hub.setLatency(100); // the second message catches up with the first: both land in the same instant
    b.send({ tap: 1 });
    run(300);
    expect(log).toHaveLength(2);
    expect(log[1].elapsed).toBe(log[0].elapsed);
    expect(log[0].at).toBeCloseTo(first, -1);
    expect(log[1].at - log[0].at).toBeGreaterThanOrEqual(95);
  });

  it('a stamp from the future or the past of that player is pulled into range', () => {
    const log: Array<{ from: string; at: number; elapsed: number }> = [];
    const { a } = playing({ reduce: stamped(log) });
    run(1000);
    const x = (hub.sentBy('amy').filter((m) => (m as { t: string }).t === 's').pop() as { x: string }).x;
    hub.transport('bo').send({ t: 'i', x, n: 1, d: [{ tap: 1 }, { tap: 1 }, { tap: 1 }, { tap: 1 }], e: [500, 100, 999_999, 'soon'] });
    run(20);
    expect(log.map((l) => l.at)).toEqual([500, 500, log[2].elapsed, log[3].elapsed]);
    expect(log[2].elapsed).toBeLessThanOrEqual(a.elapsed());
    expect(view(a).state!.taps.bo).toBe(4);
  });

  it('the host and a solo player see at === elapsed', () => {
    const log: Array<{ from: string; at: number; elapsed: number }> = [];
    const a = make('amy', null, { reduce: stamped(log) });
    a.start();
    a.startRound({ solo: true });
    run(3500);
    a.send({ tap: 1 });
    expect(log).toHaveLength(1);
    expect(log[0].at).toBe(log[0].elapsed);
  });
});

describe('LiveEngine — the last moment', () => {
  it('the final state on the guest is the host\'s, without unconfirmed predictions on top', () => {
    const { a, b } = playing({}, { predict: true });
    hub.dropWhen((m) => (m as { t: string }).t === 'i');
    b.send({ tap: 1 });
    expect(view(b).state!.taps.bo).toBe(1);
    a.end({ winner: 'amy' });
    run(50);
    expect(view(b)).toMatchObject({ phase: 'ended', result: { winner: 'amy' } });
    expect(view(b).state!.taps).toEqual(view(a).state!.taps);
  });

  it('end() from the guest does not overtake inputs that are still queued', () => {
    const { a, b } = playing({}, { inputHz: 1 });
    b.send({ tap: 1 });
    b.send({ tap: 1 });
    b.send({ tap: 1 });
    b.end({ winner: 'bo' });
    run(50);
    expect(view(a)).toMatchObject({ phase: 'ended', result: { winner: 'bo' } });
    expect(view(a).state!.taps.bo).toBe(3);
  });
});
