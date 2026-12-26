import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRng } from '@/core/match/rng';
import { deserializeState, legalMoves, serializeState, type Move } from '@/kits/arcade-seaglass-kit';
import { TARGET } from '../rules/constants';
import { reduceSwap, setupDuel, type DuelState } from '../rules/duel';
import { BEAT_MS, HOLD_MS, SENDING_AFTER_MS, Stage, type StageEvents, type StageOptions } from './stage';

const moveOf = (s: DuelState, n = 0): Move => legalMoves(deserializeState(s.packed))[n];
const next = (s: DuelState): DuelState => reduceSwap(s, moveOf(s), s.turnSeat);
const s0 = setupDuel(createRng('stage'));
const s1 = next(s0);
const s2 = next(s1);
const s3 = next(s2);
const s4 = next(s3);
const doc = (state: DuelState, moveCount: number) => ({ state, moveCount });

const events = () => ({ onGain: vi.fn(), onTurnShown: vi.fn(), onFinish: vi.fn(), onMismatch: vi.fn() }) satisfies StageEvents;
const stageOn = (state: DuelState, moveCount: number, opts: Partial<StageOptions> = {}): Stage =>
  new Stage(doc(state, moveCount), { mySeat: 1, replays: true, seenTurn: 0, ...opts });
const shown = (stage: Stage): string => serializeState(stage.get().board);

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe("watching the partner's turn", () => {
  it('plays both swaps from the board before them, meters trailing, then rests on the stored board', () => {
    const on = events();
    const stage = stageOn(s2, 2, { events: on });
    expect(shown(stage)).toBe(s0.packed);
    expect(stage.get()).toMatchObject({ meters: s0.meters, phase: 'idle' });
    vi.advanceTimersByTime(5000);
    expect(shown(stage)).toBe(s0.packed); // the deal card is still up

    stage.start();
    expect(stage.get()).toMatchObject({ phase: 'watch', watch: { seat: 0, swap: 1, of: 2, film: true } });
    vi.advanceTimersByTime(HOLD_MS);
    expect(shown(stage)).toBe(s1.packed);
    expect(stage.get().meters).toEqual(s0.meters);
    stage.stepsDone();
    expect(stage.get().meters).toEqual(s1.meters);
    vi.advanceTimersByTime(BEAT_MS);
    expect(stage.get().watch?.swap).toBe(2);
    expect(shown(stage)).toBe(s2.packed);
    expect(stage.get().meters).toEqual(s1.meters);
    stage.stepsDone();
    vi.advanceTimersByTime(BEAT_MS);
    expect(stage.get()).toMatchObject({ phase: 'idle', watch: null, meters: s2.meters });
    expect(stage.rested).toBe(true);
    expect(on.onGain).toHaveBeenCalledTimes(2);
    expect(on.onTurnShown).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ seat: 0, turn: 1, played: true }));
    expect(on.onMismatch).not.toHaveBeenCalled();
  });

  it('skips to the end, and can be played again', () => {
    const on = events();
    const stage = stageOn(s2, 2, { events: on });
    stage.start();
    vi.advanceTimersByTime(HOLD_MS);
    stage.skip();
    stage.stepsDone(); // the board reports the animation it was cut out of
    vi.advanceTimersByTime(5000);
    expect(stage.rested).toBe(true);
    expect(stage.get().meters).toEqual(s2.meters);
    expect(on.onTurnShown).toHaveBeenCalledTimes(1);

    stage.replay();
    expect(shown(stage)).toBe(s0.packed);
    expect(stage.get().meters).toEqual(s0.meters);
    stage.skip();
    expect(on.onTurnShown).toHaveBeenCalledTimes(1);
  });

  it('starts over when the screen goes away in the middle', () => {
    const stage = stageOn(s2, 2);
    stage.start();
    vi.advanceTimersByTime(HOLD_MS);
    stage.stop();
    expect(shown(stage)).toBe(s0.packed);
    vi.advanceTimersByTime(5000);
    expect(shown(stage)).toBe(s0.packed);
    stage.start();
    expect(stage.get().phase).toBe('watch');
  });

  it('shows the stored board at once when the turn was watched, or the setting is off', () => {
    expect(shown(stageOn(s2, 2, { seenTurn: 1 }))).toBe(s2.packed);
    const on = events();
    const off = stageOn(s2, 2, { replays: false, events: on });
    expect(shown(off)).toBe(s2.packed);
    off.start();
    expect(on.onTurnShown).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ turn: 1, played: false }));
  });

  it('follows live swaps one by one, and two that land together', () => {
    const stage = stageOn(s0, 0);
    stage.start();
    stage.sync(doc(s1, 1));
    expect(stage.get().watch).toMatchObject({ swap: 1, film: false });
    stage.sync(doc(s2, 2)); // the second lands while the first is still falling
    stage.stepsDone();
    vi.advanceTimersByTime(BEAT_MS);
    expect(stage.get().watch).toMatchObject({ swap: 2, film: false });
    stage.stepsDone();
    vi.advanceTimersByTime(BEAT_MS);
    expect(stage.rested).toBe(true);

    const other = stageOn(s2, 2, { mySeat: 0 });
    other.start();
    other.sync(doc(s4, 4));
    expect(other.get().watch).toMatchObject({ seat: 1, film: true });
    expect(other.get().round).toBe(1);
    other.skip();
    expect(other.get().round).toBe(2);
  });

  it('gives way to the stored board when the replay ends somewhere else', () => {
    const on = events();
    const stage = stageOn(s0, 0, { events: on });
    stage.start();
    stage.sync(doc({ ...s1, packed: s3.packed }, 1));
    stage.stepsDone();
    vi.advanceTimersByTime(BEAT_MS);
    expect(on.onMismatch).toHaveBeenCalledTimes(1);
    expect(shown(stage)).toBe(s3.packed);
    expect(stage.rested).toBe(true);
  });

  it('ignores an older copy of the document', () => {
    const stage = stageOn(s2, 2, { seenTurn: 1 });
    stage.start();
    stage.sync(doc(s1, 1));
    expect(shown(stage)).toBe(s2.packed);
  });
});

describe('my own swap', () => {
  it('shows at once and unlocks when it has both settled and been stored', async () => {
    const on = events();
    const stage = stageOn(s0, 0, { mySeat: 0, events: on });
    stage.start();
    stage.swap(moveOf(s0), () => Promise.resolve(true));
    expect(shown(stage)).toBe(s1.packed);
    expect(stage.get()).toMatchObject({ phase: 'mine', meters: s0.meters });
    stage.stepsDone();
    expect(stage.get()).toMatchObject({ phase: 'mine', meters: s1.meters });
    await vi.advanceTimersByTimeAsync(SENDING_AFTER_MS);
    expect(stage.get().sending).toBe(true);
    stage.sync(doc(s1, 1));
    expect(stage.get()).toMatchObject({ phase: 'idle', sending: false });
    expect(on.onGain).toHaveBeenCalledTimes(1);

    stage.swap(moveOf(s1), () => Promise.resolve(true));
    stage.sync(doc(s2, 2)); // stored before the cascade has ended
    expect(stage.get().phase).toBe('mine');
    expect(stage.get().meters).toEqual(s1.meters);
    stage.stepsDone();
    expect(stage.rested).toBe(true);
    expect(on.onTurnShown).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ seat: 0, turn: 1 }));
  });

  it('is taken back when it was refused', async () => {
    const stage = stageOn(s0, 0, { mySeat: 0 });
    stage.start();
    stage.swap(moveOf(s0), () => Promise.resolve(false));
    await vi.advanceTimersByTimeAsync(0);
    expect(shown(stage)).toBe(s0.packed);
    expect(stage.get()).toMatchObject({ meters: s0.meters, phase: 'idle' });
    expect(stage.rested).toBe(true);
  });

  it('gives way when another device of mine was first', async () => {
    const elsewhere = reduceSwap(s0, moveOf(s0, 1), 0);
    const stage = stageOn(s0, 0, { mySeat: 0 });
    stage.start();
    stage.swap(moveOf(s0), () => Promise.resolve(false));
    stage.sync(doc(elsewhere, 1));
    stage.stepsDone();
    await vi.advanceTimersByTimeAsync(5000);
    expect(shown(stage)).toBe(elsewhere.packed);
    expect(stage.get().meters).toEqual(elsewhere.meters);
  });

  it('only wiggles when nothing lines up, and waits its turn', () => {
    const stage = stageOn(s0, 0, { mySeat: 0 });
    const send = vi.fn(() => Promise.resolve(true));
    stage.swap(moveOf(s0), send);
    expect(send).not.toHaveBeenCalled(); // not started
    stage.start();
    const legal = legalMoves(deserializeState(s0.packed));
    const bad = Array.from({ length: 6 }, (_, a) => ({ a, b: a + 1 })).find((m) => !legal.some((l) => (l.a === m.a && l.b === m.b) || (l.a === m.b && l.b === m.a)))!;
    stage.swap(bad, send);
    expect(send).not.toHaveBeenCalled();
    expect(stage.get().steps?.[0].t).toBe('invalid');
    expect(shown(stage)).toBe(s0.packed);
    stage.stepsDone();
    expect(stage.rested).toBe(true);
    stage.swap(moveOf(s0), send);
    stage.swap(moveOf(s0), send);
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe('the end', () => {
  const over: DuelState = { ...s2, meters: [TARGET + 1, 40], over: { winner: 0, reason: 'target' } };
  const film = (stage: Stage): void => {
    vi.advanceTimersByTime(HOLD_MS);
    for (let i = 0; i < 2; i++) { stage.stepsDone(); vi.advanceTimersByTime(BEAT_MS); }
  };
  it('is celebrated once, after the finishing swap has been shown', () => {
    const on = events();
    const stage = stageOn(over, 2, { events: on });
    stage.start();
    expect(on.onFinish).not.toHaveBeenCalled();
    film(stage);
    expect(on.onFinish).toHaveBeenCalledTimes(1);
    stage.replay();
    film(stage);
    expect(on.onFinish).toHaveBeenCalledTimes(1);
  });
  it('is quiet when a finished board is opened again', () => {
    const on = events();
    stageOn(over, 2, { seenTurn: 1, events: on }).start();
    vi.advanceTimersByTime(5000);
    expect(on.onFinish).not.toHaveBeenCalled();
  });
});
