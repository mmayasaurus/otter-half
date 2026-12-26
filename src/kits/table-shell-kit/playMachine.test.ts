import { describe, expect, it } from 'vitest';
import { EARLIER_MS, initialPlay, isIdle, nextDeadline, playReducer } from './playMachine';
import type { Batch, PlayAction, PlayState } from './playMachine';

type S = number;
type E = string;
type St = PlayState<S, string, E>;
type Act = PlayAction<S, string, E>;

const timing = { speed: 1, reduced: false } as const;
const run = (s: St, ...actions: Act[]): St => actions.reduce(playReducer<S, string, E>, s);
const tick = (now: number): Act => ({ t: 'tick', now, timing });
const batch = (n: number, over: Partial<Batch<S, E>> = {}): Batch<S, E> => ({ key: `k${n}`, n, seat: 1, by: 'sam', mine: false, events: [`e${n}`], lines: [`line ${n}`], after: n * 10, ...over });
const enqueue = (batches: Batch<S, E>[], over: Partial<Extract<Act, { t: 'enqueue' }>> = {}): Act => ({ t: 'enqueue', keys: batches.map((b) => b.key), batches, pace: 'live', now: 0, ...over });
const ready = run(initialPlay<S, string, E>(), { t: 'start', view: 0, n: 0, keys: [] });

describe('the queue', () => {
  it('shows the old position until the View has landed the move', () => {
    let s = run(ready, enqueue([batch(1)]), tick(0));
    expect(s.playing?.n).toBe(1);
    expect(s.shown).toEqual({ view: 0, n: 0 });
    s = run(s, { t: 'played', key: 'k1' }, tick(10));
    expect(s.shown).toEqual({ view: 10, n: 1 });
    expect(isIdle(s)).toBe(true);
    expect(s.unseen).toBe(true);
    expect(run(s, { t: 'seen' }).unseen).toBe(false);
  });

  it("does not let the Tide's quick reply overwrite my own move", () => {
    let s = run(ready, enqueue([batch(1, { mine: true, by: 'me' })]), enqueue([batch(2, { by: 'tide' })]), tick(0));
    expect([s.playing?.n, s.queue.length]).toEqual([1, 1]);
    s = run(s, { t: 'played', key: 'k1' }, tick(5));
    expect(s.shown?.view).toBe(10);
    expect(s.playing?.n).toBe(2);
    s = run(s, { t: 'played', key: 'k2' }, tick(9));
    expect(s.shown?.view).toBe(20);
  });

  it('ignores a second or a foreign onPlayed', () => {
    let s = run(ready, enqueue([batch(1), batch(2)]), tick(0), { t: 'played', key: 'k9' }, tick(1));
    expect(s.playing?.n).toBe(1);
    s = run(s, { t: 'played', key: 'k1' }, { t: 'played', key: 'k1' }, tick(2), { t: 'played', key: 'k1' }, tick(3));
    expect(s.playing?.n).toBe(2);
  });

  it('moves on by itself when a View never answers', () => {
    const s = run(ready, enqueue([batch(1)]), tick(0));
    const at = nextDeadline(s, timing)!;
    expect(at).toBeGreaterThan(0);
    expect(at).toBeLessThanOrEqual(6000);
    expect(run(s, tick(at - 1)).playing).not.toBeNull();
    expect(isIdle(run(s, tick(at)))).toBe(true);
  });

  it('queues a key only once', () => {
    const s = run(ready, enqueue([batch(1)]), { t: 'known', keys: ['k1', 'x'] });
    expect(s.doneKeys).toEqual(['k1', 'x']);
  });
});

describe('Catch-up', () => {
  const three = [batch(1), batch(2), batch(3)];
  const start = run(initialPlay<S, string, E>(), enqueue(three, { pace: 'catchup', base: { view: 5, n: 0 } }), tick(0));

  it('begins at the old position and holds every step for its dwell', () => {
    expect(start.shown).toEqual({ view: 5, n: 0 });
    expect(start.run).toMatchObject({ step: 1, total: 3, replay: false });
    let s = run(start, { t: 'played', key: 'k1' }, tick(100));
    expect(s.shown?.n).toBe(0);
    expect(nextDeadline(s, timing)).toBe(600);
    s = run(s, tick(600));
    expect(s.shown?.n).toBe(1);
    expect(s.run?.step).toBe(2);
  });
  it('says how many went before', () => {
    const s = run(initialPlay<S, string, E>(), enqueue(three, { pace: 'catchup', base: { view: 5, n: 0 }, earlier: 4 }), tick(0));
    expect(s.playing).toBeNull();
    expect(s.run?.preface).toBe(true);
    expect(run(s, tick(EARLIER_MS)).playing?.n).toBe(1);
  });
  it('waits for a postcard to be read between steps', () => {
    let s = run(initialPlay<S, string, E>(), enqueue([batch(1, { note: 'hello' }), batch(2)], { pace: 'catchup', base: { view: 0, n: 0 } }), tick(0));
    s = run(s, { t: 'played', key: 'k1' }, tick(700));
    expect(s.postcard?.text).toBe('hello');
    expect(s.playing).toBeNull();
    expect(run(s, tick(700 + 1200)).playing?.n).toBe(2);
  });
  it('skips to the newest position from any step, the last one included', () => {
    for (const at of [0, 1, 2]) {
      let s = start;
      for (let i = 0; i < at; i++) s = run(s, { t: 'played', key: `k${i + 1}` }, tick((i + 1) * 5000));
      s = run(s, { t: 'skip', view: 30, n: 3 });
      expect(isIdle(s)).toBe(true);
      expect([s.shown, s.lastEvents]).toEqual([{ view: 30, n: 3 }, ['e3']]);
    }
  });
  it('replays the same run and changes nothing else', () => {
    let s = start;
    for (const n of [1, 2, 3]) s = run(s, { t: 'played', key: `k${n}` }, tick(n * 1000));
    s = run(s, tick(4000), { t: 'replay' });
    expect(s.shown).toEqual({ view: 5, n: 0 });
    expect(s.run).toMatchObject({ replay: true, total: 3 });
    for (const n of [1, 2, 3]) s = run(s, tick(n * 10_000), { t: 'played', key: `k${n}` });
    s = run(s, tick(99_000));
    expect(isIdle(s)).toBe(true);
    expect([s.shown?.view, s.lastPlayedN]).toEqual([30, 3]);
  });
  it('drops everything when the move is taken back in the middle', () => {
    const s = run(start, { t: 'resync', view: 5, n: 0, fade: true });
    expect(isIdle(s)).toBe(true);
    expect(s.shown).toEqual({ view: 5, n: 0 });
    expect(run(s, { t: 'played', key: 'k1' }, tick(9000)).shown?.view).toBe(5);
  });
  it('is only for what others did: my own move plays at table speed', () => {
    expect(run(ready, enqueue([batch(1, { mine: true })], { pace: 'catchup' })).run).toBeNull();
  });
});

describe('proposal and commit', () => {
  const proposed = run(ready, { t: 'propose', move: 'x', key: 'x', reveals: false, now: 5, note: 'hi' });

  it('keeps one proposal, with its note', () => {
    expect(proposed.proposed).toMatchObject({ key: 'x', note: 'hi' });
    expect(run(proposed, { t: 'note', note: undefined }).proposed).not.toHaveProperty('note');
    expect(run(proposed, { t: 'cancel' }).proposed).toBeNull();
  });
  it('holds a revealing move back until the server has it', () => {
    let s = run(ready, { t: 'commit' }, enqueue([batch(1, { mine: true, gated: true })]), tick(0));
    expect(s.playing).toBeNull();
    expect(nextDeadline(s, timing)).toBeNull();
    s = run(s, { t: 'committed', n: 1 }, tick(1));
    expect(s.playing?.n).toBe(1);
  });
  it('a stale move leaves nothing behind', () => {
    const s = run(proposed, { t: 'commit' }, enqueue([batch(1, { mine: true })]), tick(0), { t: 'refused', view: 7, n: 1 });
    expect(s).toMatchObject({ shown: { view: 7, n: 1 }, queue: [], playing: null, hold: 'none', proposed: null });
    expect(s.fades).toBe(1);
  });
  it('an offline move goes back to being a proposal', () => {
    const s = run(proposed, { t: 'commit' }, { t: 'held', view: 0, n: 0, proposal: proposed.proposed! });
    expect(s).toMatchObject({ hold: 'offline', heldAt: 0, proposed: { key: 'x', note: 'hi' } });
    expect(run(s, { t: 'cancel' })).toMatchObject({ hold: 'none', proposed: null });
    expect(run(s, { t: 'release' })).toMatchObject({ hold: 'none', proposed: { key: 'x' } });
  });
  it('a take-back clears what was lined up on the old position, held or not', () => {
    const back: Act = { t: 'resync', view: 5, n: 1, fade: true };
    expect(run(proposed, back)).toMatchObject({ shown: { view: 5, n: 1 }, proposed: null, hold: 'none' });
    const held = run(proposed, { t: 'commit' }, { t: 'held', view: 0, n: 0, proposal: proposed.proposed! });
    expect(run(held, back)).toMatchObject({ proposed: null, hold: 'none', heldAt: null });
    expect(run(run(ready, { t: 'commit' }), back).hold).toBe('committing');
  });
  it('a resync that moves nothing keeps it, and so does one while both may move', () => {
    expect(run(proposed, { t: 'resync', view: 0, n: 0, fade: false }).proposed?.key).toBe('x');
    expect(run(proposed, { t: 'resync', view: 5, n: 1, fade: true, keep: true }).proposed?.key).toBe('x');
  });
  it('the other half of a both phase leaves my half-built turn alone', () => {
    const s = run(proposed, { t: 'absorb', key: 'z', view: 3, n: 1, events: ['e'] });
    expect(s).toMatchObject({ shown: { view: 3, n: 1 }, proposed: { key: 'x' }, unseen: true });
  });
});

it('captions run out; the same why-line within a second does not restart', () => {
  const s = run(ready, { t: 'caption', caption: { text: 'no', kind: 'why' }, now: 0, for: 3500 }, { t: 'caption', caption: { text: 'no', kind: 'why' }, now: 900, for: 3500 });
  expect(nextDeadline(s, timing)).toBe(3500);
  expect(run(s, tick(3500)).caption).toBeNull();
});
