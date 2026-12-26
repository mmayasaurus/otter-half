// @vitest-environment happy-dom
// The real screens, kits and services over two phones in memory: whole games, handed back and forth.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ANN, BEN, raft } from './testing/raft';
import type { DuelRoom, StepItem } from './logic/types';

vi.mock('@/core/sdk', async () => (await import('./testing/raft')).sdk);
vi.mock('@/core/registry', () => ({
  getFeature: (id: string) => ({ id, name: id, title: id, category: 'party', status: 'ready', icon: '🧠' }),
  useFeatures: () => ({ features: [], loading: false }),
  useFeature: () => ({ feature: undefined, loading: false }),
  useShellRoute: () => ({ match: null, loading: false }),
}));
vi.setConfig({ testTimeout: 120_000, hookTimeout: 120_000 });

const HOME = '/f/party-trivia';
let root: Root | null = null;
const settle = (ms = 15): Promise<void> => act(async () => new Promise((done) => setTimeout(done, ms)));
const text = (): string => document.body.textContent ?? '';
const path = (): string => window.location.pathname.replace(HOME, '') || '/';
const el = (sel: string): HTMLElement | null => document.querySelector<HTMLElement>(sel);
async function until(what: () => unknown): Promise<void> {
  const end = Date.now() + 20_000;
  while (!what()) {
    if (Date.now() > end) throw new Error(`gave up on ${what} at ${path()} with: ${text().slice(0, 1200)}`);
    await settle(20);
  }
}
const sees = (words: string): Promise<void> => until(() => text().includes(words));
async function close(): Promise<void> {
  await act(async () => root?.unmount());
  root = null;
  document.body.innerHTML = '';
}
/** Pick up a phone (a fresh start, like a reload) at a route. */
async function open(who: typeof ANN, sub = ''): Promise<void> {
  await close();
  raft.hold(who);
  window.history.replaceState(null, '', HOME + sub);
  const [{ default: App }, { UiRoot }] = await Promise.all([import('./App'), import('@/core/ui')]);
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root?.render(<><App /><UiRoot /></>));
  await settle();
}
const nameOf = (e: Element): string => (e.getAttribute('aria-label') ?? e.textContent ?? '').trim();
const find = (name: string | RegExp): HTMLButtonElement | undefined =>
  [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => !b.disabled && (typeof name === 'string' ? nameOf(b) === name : name.test(nameOf(b))));
async function tap(name: string | RegExp): Promise<void> {
  await until(() => find(name));
  await act(async () => find(name)!.click());
  await settle();
}
const options = (): HTMLButtonElement[] => [...document.querySelectorAll<HTMLButtonElement>('[role=radio][data-option]')];
const stepsOf = (id: string): StepItem[] => (raft.rows('party-play-kit.sessions').find((r) => r.id === id)!.data as unknown as { steps: StepItem[] }).steps;

/** Plays the open session; `picks` gives the option for a step, or the guess for the tide-breaker. */
async function play(count: number, picks: (step: StepItem, i: number) => number): Promise<void> {
  const steps = stepsOf(path().split('/')[2]!);
  for (let i = steps.length - count; i < steps.length; i++) {
    const step = steps[i]!;
    await until(() => el(`[data-question="${step.id}"]`) && !el('[data-payoff]'));
    const pick = picks(step, i);
    if (step.num) for (const digit of String(pick)) await tap(digit);
    else await act(async () => options()[pick]!.click());
    await tap('Lock in');
    await until(() => el('[data-payoff]'));
    expect(text()).toContain(step.explain);
    await tap(i === steps.length - 1 ? 'Done' : 'Next');
  }
}
const right = (step: StepItem): number => step.num?.value ?? step.a;
const wrong = (step: StepItem): number => (step.num ? 1 : (step.a + 1) % 4);
const shells = (): number => raft.rows('party-play-kit.finishes').length;

// The test DOM fires frames back to back, and act() waits until nothing is queued: a draining ring would hold every
// step for its whole window. Frames at a calmer pace let the test go on while the clock runs.
beforeAll(() => {
  const frame = (fn: FrameRequestCallback): number => setTimeout(() => fn(performance.now()), 60) as unknown as number;
  vi.stubGlobal('requestAnimationFrame', frame);
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
  window.requestAnimationFrame = frame;
  window.cancelAnimationFrame = (id) => clearTimeout(id);
  // React asks for this wherever it schedules, not only inside act().
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
});
beforeEach(() => { sessionStorage.clear(); localStorage.clear(); raft.reset(); });
afterEach(close);

describe('the lobby', () => {
  it('has one way in on a first visit, and no record lines', async () => {
    await open(ANN);
    await sees("Play today's six");
    await until(() => text().includes('Questions met: 0 of 540'));
    expect(el('[data-totals]')).toBeNull();
    expect(text()).not.toContain('Duels between you');
    expect(find('Play live')).toBeUndefined();
  });
  it('unpaired: the six and the spar work, duels and climbs wait', async () => {
    raft.reset({ alone: true });
    await open(ANN);
    await sees("Play today's six");
    expect(find('Start a climb')).toBeUndefined();
    expect(find('Start a leg')).toBeUndefined();
    await tap("Play today's six");
    await play(6, right);
    await sees('You knew 6 of 6');
  });
  it('keeps at least six categories on', async () => {
    await open(ANN);
    await tap('More');
    await until(() => document.querySelector('[role^=menuitem]'));
    await act(async () => [...document.querySelectorAll<HTMLElement>('[role^=menuitem]')].find((m) => nameOf(m) === 'Categories')!.click());
    await until(() => document.querySelectorAll('[role=switch]').length === 12);
    for (let i = 0; i < 7; i++) { await act(async () => document.querySelectorAll<HTMLElement>('[role=switch]')[i]!.click()); await settle(30); }
    await sees('Keep at least six in play.');
    expect(document.querySelectorAll('[role=switch][aria-checked=true]')).toHaveLength(6);
  });
});

describe('played apart (acceptance 14)', () => {
  it('a daily and a leg: the same results, one reward and one count each', async () => {
    // (a) Ben is away. Ann plays both.
    await open(ANN);
    await tap("Play today's six");
    const daily = path();
    await play(6, (s, i) => (i < 3 ? right(s) : wrong(s)));
    await sees('You knew 3 of 6');
    expect(text()).not.toContain('Between you, you knew');
    await open(ANN);
    await sees('Yours are in: you knew 3 of 6.');
    await tap('Start a leg');
    await tap('Deal my leg');
    await until(() => path().startsWith('/s/'));
    const leg = path();
    expect(leg).not.toBe(daily);
    expect(new Set(stepsOf(leg.split('/')[2]!).slice(0, 7).map((s) => s.cat)).size).toBe(7);
    await play(8, (s, i) => (s.num ? s.num.value + 3 : i < 4 ? right(s) : wrong(s)));
    await sees('Your leg: 400 points');
    await open(ANN);
    await sees('Your leg is already floating.');

    // (b, c) Ben finds both and sees each result at once.
    await open(BEN);
    await sees('A Duel leg is waiting for you');
    await sees("Today's six is ready when you are.");
    await tap("Play today's six");
    expect(path()).toBe(daily);
    await play(6, (s, i) => (i > 3 ? right(s) : wrong(s)));
    await sees('Between you, you knew 5 of 6.');
    await sees('Only you knew 2.');
    await sees('Only Ann knew 3.');
    // Leaving at once: the payout may still be on its way, but the result is not offered again.
    await tap('Back to the tides');
    await sees('A Duel leg is waiting for you');
    expect(document.querySelectorAll('[data-row=pop]')).toHaveLength(0);
    await open(BEN, leg);
    await play(8, (s, i) => (s.num ? s.num.value + 1 : i > 2 && i < 7 && i !== 6 ? right(s) : i === 2 ? right(s) : wrong(s)));
    await sees('Level at 400. The tide-breaker goes to you.');
    await until(() => shells() === 2);

    // (d) Ann opens later: the same story from her side.
    await open(ANN);
    await until(() => document.querySelectorAll('[data-row=pop]').length === 2);
    await open(ANN, daily);
    await sees('Between you, you knew 5 of 6.');
    await open(ANN, leg);
    await sees('Level at 400. The tide-breaker goes to Ben.');
    await until(() => raft.rows('party-trivia.views').length === 4);

    // (e, f) Counted once, whoever looks how often.
    for (const who of [ANN, BEN, ANN]) { await open(who, leg); await sees('Level at 400.'); await open(who, daily); await sees('Between you'); }
    await settle(100);
    expect(raft.rows('party-trivia.tallies')[0]!.data).toMatchObject({ dailies: 1, dailyKnown: 5, duels: 1, duelWins: { bbb: 1 } });
    expect(raft.rows('party-trivia.history')).toHaveLength(2);
    await open(ANN);
    await sees('Duels between you: you 0 · Ben 1 · level 0');
    await open(BEN);
    await sees('Duels between you: you 1 · Ann 0 · level 0');
    await open(BEN, '/history');
    await sees('You nearer on the tide-breaker');
  });
});

describe('the daily without a connection', () => {
  it('plays on this phone, survives a reload and is handed over once', async () => {
    const answer = async (n: number, from = 0): Promise<void> => {
      for (let i = from; i < from + n; i++) {
        await until(() => options().length === 4);
        await act(async () => options()[0]!.click());
        await tap('Lock in');
        await until(() => el('[data-payoff]'));
        await tap(i === 5 ? 'Done' : 'Next');
      }
    };
    raft.net(false);
    await open(ANN);
    await tap("Play today's six");
    const route = path();
    await answer(3);
    expect(raft.rows('party-play-kit.sessions')).toHaveLength(0);
    await open(ANN);
    await tap('Carry on (3 of 6)');
    await answer(3, 3);
    await sees('Your six are safe on this phone.');
    const knew = /You knew \d of 6/.exec(text())![0];
    await open(ANN);
    await sees('Yours are in: you knew');
    await sees('Saved on this phone, will sync.');
    // Back in range: the same six, now shared, and nothing left behind.
    await open(ANN, route);
    raft.net(true);
    await until(() => el('[data-view=waiting]'));
    await sees(knew);
    expect(raft.rows('party-play-kit.sessions')).toHaveLength(1);
    expect(localStorage.getItem('party-trivia.carried.raft-one.aaa')).toBeNull();
    // Ben gets the very same questions, and the pair result opens.
    await open(BEN, route);
    await play(6, right);
    await sees('Between you, you knew 6 of 6.');
  });
});

describe('the climb', () => {
  it('goes up together, with a hand on the way, and ends on both phones', async () => {
    await open(ANN);
    await tap('Start a climb');
    await until(() => path().startsWith('/climb/m/'));
    const route = path();
    const state = () => (raft.rows('party-trivia.climb.matches')[0]!.data as unknown as { state: { q: StepItem; answerer: 0 | 1; best: number; ropes: number; phase: string; step: number }; players: string[] });
    const phoneOf = (seat: number): typeof ANN => (state().players[seat] === ANN.id ? ANN : BEN);
    const answer = async (pick: (s: StepItem) => number): Promise<void> => {
      const { q, answerer } = state().state;
      await open(phoneOf(answerer), route);
      if (el('[data-climb-view=outcome]')) await tap('Next');
      await until(() => el('[data-climb-view=answer]') && options().length);
      await act(async () => options()[pick(q)]!.click());
      await tap('Lock in');
      await until(() => state().state.q.id !== q.id || state().state.phase === 'over');
      await until(() => el('[data-climb-view=outcome]'));
    };
    await answer(right);
    await sees('Step 1 cleared. On you go.');
    // A hand: half and half, with a note.
    const { answerer } = state().state;
    await open(phoneOf(answerer), route);
    if (el('[data-climb-view=outcome]')) await tap('Next');
    await tap(/^Ask .* for a hand$/);
    await sees('Asked. Over to');
    await open(phoneOf(1 - answerer), route);
    if (el('[data-climb-view=outcome]')) await tap('Next');
    await tap('Half and half');
    await open(phoneOf(answerer), route);
    await until(() => document.querySelectorAll('[data-option=washed]').length === 2);
    await act(async () => options().find((o) => nameOf(o) === state().state.q.opts[state().state.q.a])!.click());
    await tap('Lock in');
    await until(() => state().state.step === 3);
    // Three slips below the first ledge end it at step two.
    for (let i = 0; i < 3; i++) await answer(wrong);
    expect(state().state).toMatchObject({ phase: 'over', best: 2, ropes: 0 });
    for (const who of [ANN, BEN]) {
      await open(who, route);
      if (el('[data-climb-view=outcome]')) await tap('Next');
      await sees('You reached step 2 of 12.');
      await until(() => raft.rows('party-trivia.views').some((v) => v.by === who.id));
    }
    expect(raft.rows('party-trivia.tallies')[0]!.data).toMatchObject({ climbs: 1, climbBest: 2 });
    await tap('Climb again');
    await until(() => path() !== route && path().startsWith('/climb/m/'));
    expect(raft.rows('party-trivia.climb.matches')).toHaveLength(2);
  });
});

describe('the spar', () => {
  it('works offline, survives a reload and touches nothing shared', async () => {
    await open(ANN, '/solo');
    await until(() => document.querySelectorAll('[data-category]').length === 3);
    raft.net(false);
    for (let round = 0; round < 7; round++) {
      await until(() => document.querySelectorAll('[data-category]').length === 3);
      await act(async () => document.querySelector<HTMLButtonElement>('[data-category]')!.click());
      await until(() => options().length === 4);
      if (round === 2) { const q = el('[data-question]')!.dataset.question; await open(ANN, '/solo'); expect(el('[data-question]')!.dataset.question).toBe(q); }
      await act(async () => options()[0]!.click());
      await tap('Lock in');
      await until(() => el('[data-payoff]'));
      await sees("Barnacle's pick");
      await tap(round === 6 ? 'See how it went' : 'Next');
    }
    await until(() => el('[data-result=solo]'));
    await settle(100);
    expect(raft.rows('party-trivia.tallies')).toHaveLength(0);
    expect(raft.rows('party-trivia.history')).toHaveLength(0);
    expect(raft.rows('party-trivia.solo')[0]!.data).toMatchObject({ runs: 1, answered: 7 });
  });
});

describe('the live duel', () => {
  const room = (): { state: DuelRoom; round: number } => raft.rows('party-trivia.rooms')[0]!.data as unknown as { state: DuelRoom; round: number };
  it('plays every round to a result, and a sleeping phone washes one out', async () => {
    raft.near(HOME);
    await open(ANN);
    await tap('Play live');
    await tap('Set it up');
    await until(() => path().startsWith('/r/'));
    const route = path();
    await tap('Ready');
    await open(BEN);
    await tap(/A live Duel is set up/);
    expect(path()).toBe(route);
    await tap('Ready');
    // Ben holds seat 1: his phone waits a moment, then starts it alone.
    raft.skip(3_500);
    await until(() => room().state.phase === 'pick');
    raft.skip(4_000);
    const seatPhone = (seat: number): typeof ANN => (seat === 0 ? ANN : BEN);
    let washed = false;
    while (room().state.phase !== 'done') {
      const { state } = room();
      if (state.phase === 'pick') {
        await open(seatPhone(state.picker!), route);
        await until(() => document.querySelectorAll('[data-category]:not([disabled])').length === 3);
        await act(async () => document.querySelector<HTMLButtonElement>('[data-category]')!.click());
        await until(() => room().state.phase === 'question');
        continue;
      }
      const before = JSON.stringify([state.roundNo, state.voids, state.item?.id]);
      raft.skip(2_200);
      if (!washed && state.roundNo === 2) {
        // Ann answers, Ben's phone sleeps through it.
        washed = true;
        await open(ANN, route);
        await until(() => options().length === 4);
        await act(async () => options()[0]!.click());
        await tap('Lock in');
        raft.skip(24_000);
        await until(() => el('[data-phase=paused]'));
        raft.skip(20_000);
        await open(BEN, route);
        await until(() => el('[data-phase=washed]'));
        raft.skip(5_500);
        await until(() => JSON.stringify([room().state.roundNo, room().state.voids, room().state.item?.id]) !== before);
        expect(room().state).toMatchObject({ roundNo: 2, voids: 1 });
        continue;
      }
      for (const who of [ANN, BEN]) {
        await open(who, route);
        if (state.item!.num) { await until(() => find('7')); await tap('7'); } else {
          await until(() => options().length === 4);
          await act(async () => options()[who === ANN ? state.item!.a : (state.item!.a + 1) % 4]!.click());
        }
        await tap('Lock in');
      }
      await until(() => el('[data-phase=reveal]'));
      raft.skip(4_100);
      await tap(/^(Next|See how it went)$/);
      await until(() => JSON.stringify([room().state.roundNo, room().state.voids, room().state.item?.id]) !== before || room().state.phase === 'done');
    }
    expect(room().state.log).toHaveLength(7);
    expect(room().state.winner).toBe(0);
    await until(() => el('[data-result=duel]'));
    await sees('Ann takes this tide');
    await until(() => raft.rows('party-trivia.tallies').length === 1);
    await open(ANN, route);
    await sees('You take this tide');
    expect(raft.rows('party-trivia.tallies')[0]!.data).toMatchObject({ duels: 1, duelWins: { aaa: 1 } });
  });
});

describe('launched from an evening', () => {
  it('both phones land in the same short climb and go back with a result', async () => {
    const { encodeEntry } = await import('@/kits/party-play-kit');
    const launch = { playlistId: 'evening', stepIndex: 1, returnTo: '/f/party-moonpath/evening', mode: 'climb', rounds: 3 };
    const go = `/go/${encodeEntry({ mode: 'climb', rounds: 3, launch })}`;
    await open(BEN, go);
    await until(() => path().startsWith('/r/'));
    const route = path();
    await open(ANN, go);
    await until(() => path() === route && el('[data-climb-view]'));
    const climb = () => (raft.rows('party-trivia.rooms')[0]!.data as unknown as { state: { climb: { q: StepItem; answerer: 0 | 1; phase: string; t: number } } }).state.climb;
    while (climb().phase !== 'over') {
      const { q, answerer, t } = climb();
      await open(answerer === 0 ? ANN : BEN, route);
      if (el('[data-climb-view=outcome]')) await tap('Next');
      await until(() => options().length);
      await act(async () => options()[q.a]!.click());
      await tap('Lock in');
      await until(() => climb().t !== t || climb().phase === 'over');
    }
    await tap('Next');
    await sees('The top. Every step of it.');
    await until(() => raft.rows('party-play-kit.handoffs').length === 1);
    await tap('Back to Moonpath');
    expect(window.location.pathname).toBe('/f/party-moonpath/evening');
  });
});
