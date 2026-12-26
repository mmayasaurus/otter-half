import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TableSession } from '@/kits/table-core-kit';
import { BotCancelled, BotNoMoves, BotNotToMove, isBotCancelled } from './types';
import type { BotChooser, BotHandle, BotSpec } from './types';
import { connectBot, localBot } from './connect';
import { decide } from './decide';
import { decisionKey } from './rand';
import { tuneLevels } from './levels';
import type { FromWorker, ToWorker } from './protocol';
import { answer, serveBot } from './serve';
import { alphaBeta } from './strategies/alphaBeta';
import { greedy, ruleBased, switchStrategy } from './strategies/simple';
import { endlessScore, fakeClock, fixtures } from './testing';
import type { EndlessMove, EndlessState, LadderMove, LadderState } from './testing';
import { flat, ladderSpec, rungs, tic, ticSpec } from './testkit';

vi.setConfig({ testTimeout: 30_000 }); // real searches, on a machine that may be very busy

/** A stand-in worker: `reply` decides what comes back for each message, after structured clone and a delay. */
class FakeWorker extends EventTarget {
  sent: ToWorker[] = [];
  terminated = false;
  constructor(private reply: (m: ToWorker, post: (r: FromWorker) => void) => void, private delay = 1) { super(); }
  postMessage(m: ToWorker) {
    const msg = structuredClone(m);
    this.sent.push(msg);
    setTimeout(() => {
      if (!this.terminated) this.reply(msg, (r) => this.dispatchEvent(new MessageEvent('message', { data: structuredClone(r) })));
    }, this.delay);
  }
  terminate() { this.terminated = true; }
}
const serving = (spec: BotSpec<any, any>, delay?: number) => new FakeWorker((m, post) => answer(spec, m, post), delay);
const connect = <S, M>(w: FakeWorker, spec: BotSpec<S, M>) => connectBot(() => w as unknown as Worker, spec);

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.useFakeTimers();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
/** Settle a promise while fake time runs. */
async function run<T>(p: Promise<T>, ms = 6000): Promise<T> {
  p.catch(() => {});
  await vi.advanceTimersByTimeAsync(ms);
  return p;
}
const quick = { pace: 0 };
const scores = rungs([50, 40, 30]);
const board = tic([0], [], 1);

describe('worker mode', () => {
  it('matches decide for the same inputs', async () => {
    const spec = ticSpec(tuneLevels({ ripple: { timeBoxMs: 1500 } }));
    const h = connect(serving(spec), spec);
    expect(h.status).toMatchObject({ state: 'idle', where: 'starting' });
    for (let i = 0; i < 10; i++) {
      expect(await run(h.choose(board, 1, 'ripple', `s${i}`, quick), 50)).toEqual(decide(spec, board, 1, 'ripple', `s${i}`).move);
      expect(h.lastInfo?.where).toBe('worker');
    }
    expect(h.status.where).toBe('worker');
    expect(await h.warm()).toBe('worker');
  });
  it('sends only the masked, scrubbed view', async () => {
    const spec: BotSpec<any, any> = { game: fixtures.peek, strategy: greedy({ score: () => 0 }), levels: flat({}) };
    const w = serving(spec);
    await run(connect(w, spec).choose({ secret: 3, guess: null }, 0, 'swell', 's', quick));
    expect(w.sent[1]).toMatchObject({ t: 'go', view: { secret: -1 } });
    expect(warn).toHaveBeenCalledTimes(1);

    const dice: BotSpec<any, any> = { game: fixtures.roller, strategy: greedy({ score: () => 0 }), levels: flat({}) };
    const w2 = serving(dice);
    await run(connect(w2, dice).choose({ cur: { seed: 'match-seed', n: 4 }, totals: [0, 0], turn: 0, target: 9 }, 0, 'swell', 'match-seed/tide/4', quick));
    expect(w2.sent).toHaveLength(2);
    expect(JSON.stringify(w2.sent)).not.toContain('match-seed');
  });
  it('does nothing outside a worker', () => {
    expect(() => serveBot(ladderSpec(flat({})))).not.toThrow();
  });
});

describe('fallback', () => {
  const spec = ladderSpec(flat({}));
  async function endsInline(h: BotHandle<LadderState, LadderMove>, degraded?: string) {
    expect((await run(h.choose(scores, 0, 'surge', 's', quick))).rung).toBe(0);
    expect(h.status).toMatchObject({ state: 'idle', where: 'inline' });
    expect(h.lastInfo?.where).toBe('inline');
    expect(h.lastInfo?.degraded).toBe(degraded);
    expect(await h.warm()).toBe('inline');
  }
  it('when makeWorker throws', () => endsInline(connectBot(() => { throw new Error('no'); }, spec)));
  it('when there is no Worker at all', () => endsInline(connectBot(() => new Worker('nowhere.js'), spec)));
  it('when the worker never says ready, after two seconds', async () => {
    const w = new FakeWorker(() => {});
    const h = connect(w, spec);
    await vi.advanceTimersByTimeAsync(1999);
    expect(h.status.where).toBe('starting');
    await vi.advanceTimersByTimeAsync(1);
    expect(h.status.where).toBe('inline');
    expect(w.terminated).toBe(true);
    await endsInline(h);
  });
  it('when the worker speaks for another version of the game', () =>
    endsInline(connect(new FakeWorker((_m, post) => post({ t: 'ready', v: 1, game: spec.game.id, version: 2 })), spec)));
  it('when the worker goes quiet mid-search', async () => {
    const w = new FakeWorker((m, post) => { if (m.t === 'hello') answer(spec, m, post); });
    await endsInline(connect(w, spec), 'worker-failed');
    expect(w.terminated).toBe(true);
  });
  it('when the worker reports an error', async () => {
    const w: FakeWorker = new FakeWorker((m, post) => (m.t === 'hello' ? answer(spec, m, post) : w.dispatchEvent(new Event('error', { cancelable: true }))));
    await endsInline(connect(w, spec), 'worker-failed');
  });
  it('when a view cannot be cloned', async () => {
    const w = serving(spec);
    const h = connect(w, spec);
    await vi.advanceTimersByTimeAsync(5);
    const odd = { ...scores, oops: () => 1 } as LadderState;
    expect((await run(h.choose(odd, 0, 'surge', 's', quick))).rung).toBe(0);
    expect(h.lastInfo?.degraded).toBe('worker-failed');
  });
  it('plays the same capped move as the worker would', async () => {
    const t = ticSpec(tuneLevels({ ripple: { timeBoxMs: 1500 } }));
    const inline = connectBot(() => { throw new Error('no'); }, t);
    for (let i = 0; i < 10; i++) {
      expect(await run(inline.choose(board, 1, 'ripple', `s${i}`, quick), 50)).toEqual(decide(t, board, 1, 'ripple', `s${i}`).move);
    }
  });
  it('yields between slices and keeps to a smaller time box', async () => {
    const c = fakeClock({ perReadMs: 1 });
    const waits: number[] = [];
    const long: BotSpec<EndlessState, EndlessMove> = {
      game: fixtures.endless, strategy: alphaBeta({ evaluate: endlessScore }), levels: flat({ depth: 40, timeBoxMs: 1500 }),
    };
    const h = localBot(long, { now: c.now, wait: async (ms) => { waits.push(ms); } });
    await h.choose({ path: 5, turn: 0 }, 0, 'surge', 's');
    expect(waits.length).toBeGreaterThan(3);
    expect(h.lastInfo?.timedOut).toBe(true);
    expect(h.lastInfo!.searchMs).toBeLessThan(330);

    // The same search behind a switchStrategy guard is still sliced, still on the smaller box, and still says so.
    const direct = waits.length;
    waits.length = 0;
    const guarded = localBot({ ...long, strategy: switchStrategy<EndlessState, EndlessMove>((v) => (v.path === 0 ? ruleBased((_v, legal) => legal[0]!) : long.strategy as never)) },
      { now: c.now, wait: async (ms) => { waits.push(ms); } });
    await guarded.choose({ path: 5, turn: 0 }, 0, 'surge', 's');
    expect(waits.length).toBeGreaterThan(direct / 2);
    expect(guarded.lastInfo).toMatchObject({ strategy: 'alphaBeta', timedOut: true });
    expect(guarded.lastInfo!.searchMs).toBeLessThan(330);
  });
});

describe('rescue', () => {
  const boom: BotSpec<LadderState, LadderMove> = { ...ladderSpec(flat({})), strategy: ruleBased(() => { throw new Error('boom'); }) };
  const cheat: BotSpec<LadderState, LadderMove> = { ...ladderSpec(flat({})), strategy: ruleBased(() => ({ rung: 9 })) };
  it.each([['strategy-error', boom], ['illegal-move', cheat]] as const)('%s still plays a legal move, the same in both modes', async (degraded, spec) => {
    const a = connect(serving(spec), spec);
    const b = localBot(spec);
    const viaWorker = await run(a.choose(scores, 0, 'swell', 's', quick));
    expect(a.lastInfo).toMatchObject({ degraded, where: 'worker' });
    const inline = await run(b.choose(scores, 0, 'swell', 's'));
    expect(b.lastInfo).toMatchObject({ degraded, where: 'inline' });
    expect(viaWorker).toEqual(inline);
    expect(scores.scores[viaWorker.rung]).toBeDefined();
    expect(warn).toHaveBeenCalled();
  });
  it('checks the worker’s own answer too', async () => {
    const spec = ladderSpec(flat({}));
    const w = new FakeWorker((m, post) => (m.t === 'hello' ? answer(spec, m, post)
      : post({ t: 'done', id: m.id, move: { rung: 42 }, info: decide(spec, scores, 0, 'swell', 's').info })));
    const h = connect(w, spec);
    expect(scores.scores[(await run(h.choose(scores, 0, 'swell', 's', quick))).rung]).toBeDefined();
    expect(h.lastInfo?.degraded).toBe('illegal-move');
  });
});

describe('one move at a time', () => {
  const spec = ladderSpec(flat({}));
  it.each(['worker', 'local'])('a new call supersedes the old one (%s)', async (kind) => {
    const h = kind === 'worker' ? connect(serving(spec, 20), spec) : localBot(spec, { pace: 1 });
    await vi.advanceTimersByTimeAsync(30);
    const first = h.choose(scores, 0, 'surge', 'a');
    const second = h.choose(rungs([1, 2]), 0, 'surge', 'b');
    await expect(first).rejects.toBeInstanceOf(BotCancelled);
    expect((await run(second)).rung).toBe(1);
  });
  it('holds the next search until the worker is free, and skips superseded ones', async () => {
    const w = serving(spec, 100);
    const h = connect(w, spec);
    await vi.advanceTimersByTimeAsync(150);
    const calls: Promise<unknown>[] = [];
    for (const seed of ['a', 'b', 'c']) {
      calls.push(h.choose(scores, 0, 'surge', seed, quick).catch((e) => e));
      await vi.advanceTimersByTimeAsync(10);
    }
    expect(w.sent).toHaveLength(2); // hello, a
    const out = await run(Promise.all(calls));
    expect(out.map(isBotCancelled)).toEqual([true, true, false]);
    expect(w.sent.map((m) => (m.t === 'go' ? m.key : m.t))).toEqual(['hello', decisionKey('a', 'surge', 0, 'move'), decisionKey('c', 'surge', 0, 'move')]);
  });
  it('cancel and dispose reject what is pending', async () => {
    const h = connect(serving(spec), spec);
    const a = h.choose(scores, 0, 'surge', 'a');
    h.cancel();
    await expect(a).rejects.toBeInstanceOf(BotCancelled);
    expect(h.status.state).toBe('idle');
    const b = h.choose(scores, 0, 'surge', 'b');
    h.dispose();
    await expect(b).rejects.toSatisfy(isBotCancelled);
    expect(h.status.state).toBe('disposed');
    await expect(h.choose(scores, 0, 'surge', 'c')).rejects.toBeInstanceOf(BotCancelled);
    await expect(h.hint(scores, 0)).rejects.toBeInstanceOf(BotCancelled);
    await vi.advanceTimersByTimeAsync(5000);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('reports caller mistakes as they are', async () => {
    const h = localBot(ticSpec(flat({ depth: 1 })));
    await expect(h.choose(tic([], []), 1, 'surge', 's')).rejects.toBeInstanceOf(BotNotToMove);
    await expect(h.choose(tic([0, 1, 2], [3, 4]), 1, 'surge', 's')).rejects.toBeInstanceOf(BotNoMoves);
    expect(h.status.state).toBe('idle');
  });
});

describe('a hint while the Tide picks its own move', () => {
  // Both seats step once, in either order, like anchoring two fleets.
  const game = { ...fixtures.ladder, toMove: () => 'both' as const, legalMoves: (s: LadderState) => s.scores.map((_, rung) => ({ rung })) };
  const spec: BotSpec<LadderState, LadderMove> = { ...ladderSpec(flat({ thinkMs: [400, 800] })), game };
  const handles: [string, () => BotHandle<LadderState, LadderMove>][] = [
    ['worker', () => connect(serving(spec, 20), spec)],
    ['page', () => localBot(spec, { pace: 1 })],
    ['lost worker', () => connect(new FakeWorker((m, post) => { if (m.t === 'hello') answer(spec, m, post); }), spec)],
  ];
  const theirs = rungs([1, 9, 2]);
  const mine = rungs([1, 2, 9]);
  it.each(handles)('both answer, whichever is asked first (%s)', async (_kind, make) => {
    for (const hintFirst of [false, true]) {
      const h = make();
      const ask = { move: () => h.choose(theirs, 1, 'surge', 's'), hint: () => h.hint(mine, 0) };
      const first = hintFirst ? ask.hint() : ask.move();
      const second = hintFirst ? ask.move() : ask.hint();
      expect(h.status).toMatchObject({ state: 'thinking', purpose: 'move' });
      const out = await run(Promise.all([first, second]));
      expect(out).toEqual(hintFirst ? [{ rung: 2 }, { rung: 1 }] : [{ rung: 1 }, { rung: 2 }]);
      expect(h.status.state).toBe('idle');
      h.dispose();
    }
  });
  it.each(handles)('a new hint replaces only the old hint, a new move only the old move (%s)', async (_kind, make) => {
    const h = make();
    const calls = [h.hint(theirs, 0), h.choose(mine, 1, 'surge', 'a'), h.hint(mine, 0), h.choose(theirs, 1, 'surge', 'b')].map((p) => p.catch((e) => e));
    const [oldHint, oldMove, hint, move] = await run(Promise.all(calls));
    expect([oldHint, oldMove].map(isBotCancelled)).toEqual([true, true]);
    expect([hint, move]).toEqual([{ rung: 2 }, { rung: 1 }]);
    expect(h.status.state).toBe('idle');
  });
  it.each(handles)('cancel and dispose turn both away (%s)', async (_kind, make) => {
    for (const end of ['cancel', 'dispose'] as const) {
      const h = make();
      const calls = [h.choose(theirs, 1, 'surge', 's'), h.hint(mine, 0)].map((p) => p.catch((e) => e));
      h[end]();
      expect((await run(Promise.all(calls))).map(isBotCancelled)).toEqual([true, true]);
      expect(h.status.state).toBe(end === 'cancel' ? 'idle' : 'disposed');
    }
  });
  it('gives each search on the page its whole time box, one after the other', async () => {
    const c = fakeClock({ perReadMs: 1 });
    const walk = { ...fixtures.endless, toMove: () => 'both' as const, legalMoves: () => [0, 1, 2].map((way) => ({ way })) };
    const seen: string[] = [];
    const strategy = { name: 'watched', describe: () => '', pick: () => ({ way: 0 }), begin: (ctx: any) => {
      let steps = 0;
      return {
        step: () => { seen.push(ctx.tune.blunderRate === 0.5 ? 'move' : 'hint'); return ++steps === 3; },
        result: () => ({ moves: [{ move: { way: 1 }, score: 0, exact: true }], scored: true, depth: 1, nodes: 1, timedOut: false }),
      };
    } };
    const h = localBot<any, any>({ game: walk, strategy, levels: flat({ blunderRate: 0.5 }) }, { now: c.now, wait: async () => {} });
    await Promise.all([h.choose({ path: 1, turn: 0 }, 1, 'surge', 's'), h.hint({ path: 2, turn: 0 }, 0)]);
    expect(seen).toEqual(['move', 'move', 'move', 'hint', 'hint', 'hint']);
  });
});

describe('thinking beat', () => {
  const tuned = ladderSpec(flat({ thinkMs: [400, 800] }));
  function paced(pace: number) {
    const c = fakeClock();
    const waits: number[] = [];
    const h = localBot(tuned, { pace, now: c.now, wait: async (ms) => { waits.push(ms); c.advance(ms); } });
    return { h, waits };
  }
  it('stays inside the level’s range, and close calls take longer', async () => {
    for (let i = 0; i < 20; i++) {
      const close = paced(1);
      await close.h.choose(rungs([50, 50]), 0, 'surge', `s${i}`);
      const clear = paced(1);
      await clear.h.choose(rungs([500, 50]), 0, 'surge', `s${i}`);
      for (const { waits } of [close, clear]) {
        expect(waits).toHaveLength(1);
        expect(waits[0]).toBeGreaterThanOrEqual(400);
        expect(waits[0]).toBeLessThanOrEqual(800);
      }
      expect(clear.waits[0]!).toBeLessThan(close.waits[0]!);
    }
  });
  it('is short for a single move and for the rest of a turn, and scales with pace', async () => {
    const a = paced(1);
    await a.h.choose(rungs([5]), 0, 'surge', 's');
    await a.h.choose(rungs([5, 5]), 0, 'surge', 's', { chained: true });
    a.h.setPace(2);
    await a.h.choose(rungs([5]), 0, 'surge', 's');
    await a.h.choose(rungs([5]), 0, 'surge', 's', { pace: 0 });
    a.h.setPace(0);
    await a.h.choose(rungs([5, 5]), 0, 'surge', 's');
    await a.h.hint(rungs([5, 5]), 0);
    expect(a.waits).toEqual([250, 250, 500]);
  });
  it('hides the search inside the beat', async () => {
    const spec = ladderSpec(flat({ thinkMs: [500, 500] }));
    const h = connect(serving(spec, 100), spec);
    let at = -1;
    const t0 = performance.now();
    void h.choose(scores, 0, 'surge', 's').then(() => (at = performance.now() - t0));
    await vi.advanceTimersByTimeAsync(1000);
    expect(at).toBeGreaterThanOrEqual(499);
    expect(at).toBeLessThanOrEqual(502);
  });
});

describe('hints', () => {
  it('give the unslipping Surge move, the same every time', async () => {
    const spec = ladderSpec(tuneLevels({ surge: { blunderRate: 0.5, blunderSpan: 1e9, evalNoise: 900 } }));
    const h = localBot(spec, { pace: 1 });
    for (let i = 0; i < 5; i++) expect(await run(h.hint(scores, 0), 10)).toEqual({ rung: 0 });
    expect(h.lastInfo).toMatchObject({ level: 'surge', thinkMs: 0, blundered: false });
    const tied = await run(h.hint(rungs([7, 7, 7, 7]), 0), 10);
    for (let i = 0; i < 5; i++) expect(await run(h.hint(rungs([7, 7, 7, 7]), 0), 10)).toEqual(tied);
  });
  it('are null when there is nothing to hint', async () => {
    const spec = ladderSpec(flat({}));
    const h = localBot(spec);
    expect(await h.hint(scores, 1)).toBeNull();
    expect(await h.hint({ ...scores, picked: 1 }, 0)).toBeNull();
    expect(await localBot({ ...spec, hint: false }).hint(scores, 0)).toBeNull();
    expect(await run(localBot({ ...spec, hint: { level: 'ripple' } }).hint(scores, 0))).toEqual({ rung: 0 });
  });
  it('do not disturb the Tide when it is not the asker’s move', async () => {
    const h = localBot(ladderSpec(flat({})), { pace: 1 });
    const move = h.choose(scores, 0, 'surge', 's');
    expect(await h.hint(scores, 1)).toBeNull();
    expect((await run(move)).rung).toBe(0);
  });
  it('never reveal a hidden value', async () => {
    const spec: BotSpec<any, any> = { game: fixtures.peek, strategy: greedy({ score: (v, m) => (v.secret === m.guess ? 1000 : 0) }), levels: flat({}) };
    const h = localBot(spec);
    const answers = new Set<number>();
    for (const secret of [1, 2, 3, 4, 5]) answers.add((await run(h.hint({ secret, guess: null }, 0), 10)).guess);
    expect(answers.size).toBe(1);
  });
});

it('publishes frozen status snapshots that React can compare', async () => {
  const spec = ladderSpec(flat({}));
  const h = connect(serving(spec), spec);
  const { choose, subscribe } = h;
  const seen: string[] = [];
  let infoAtIdle: unknown = 'unset';
  const off = subscribe(() => {
    expect(Object.isFrozen(h.status)).toBe(true);
    seen.push(`${h.status.state}/${h.status.where}`);
    if (h.status.state === 'idle' && seen.length > 2) infoAtIdle = h.lastInfo;
  });
  expect(h.status).toBe(h.status);
  await run(choose(scores, 0, 'surge', 's'));
  expect(seen).toEqual(['thinking/starting', 'thinking/worker', 'idle/worker']);
  expect(infoAtIdle).toBe(h.lastInfo);
  off();
  await run(choose(scores, 0, 'surge', 's'));
  expect(seen).toHaveLength(3);
});

it('answers even when a status listener throws', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const h = localBot(ladderSpec(flat({})));
  h.subscribe(() => { throw new Error('listener'); });
  expect(await run(h.choose(scores, 0, 'surge', 's'))).toEqual({ rung: 0 });
  expect(error).toHaveBeenCalled();
});

it('fits core’s BotChooser and session', () => {
  const chooser: BotChooser<LadderState, LadderMove> = localBot(ladderSpec(flat({}))).choose;
  type Level = NonNullable<TableSession<LadderState, LadderMove, never>['botLevel']>;
  const level: Level = 'ripple';
  expect([typeof chooser, level]).toEqual(['function', 'ripple']);
});
