// @vitest-environment happy-dom
// The real screens over the real arcade kit, on a Raft in memory; only the versus link is scripted. Time is simulated.
import { MotionGlobalConfig } from 'motion/react';
import { StrictMode, act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', () => import('./testing/raft'));
vi.mock('@/kits/arcade-kit', async (original) => ({
  ...(await original<typeof import('@/kits/arcade-kit')>()), useVersusLink: (await import('./testing/link')).useVersusLink,
}));

import { go } from '@/core/nav';
import { stats } from '@/core/services';
import { UiRoot } from '@/core/ui';
import App from './App';
import { COPY } from './content/copy';
import type { GauntletSave } from './logic/gauntlet';
import type { SeriesHalfDoc } from './logic/series';
import { AVERY, BLAKE, blakeWrites, db, reset } from './testing/raft';
import { mine, referee, sent } from './testing/link';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
// happy-dom has no animations worth waiting for: a jump of the fish is only its call here.
Element.prototype.animate = () => ({ cancel: () => undefined, pause: () => undefined, finish: () => undefined, finished: Promise.resolve() }) as unknown as Animation;
MotionGlobalConfig.skipAnimations = true;
Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 360 });
Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 420 });

const NOON = new Date(2027, 0, 14, 12).getTime();
const HOME = '/f/arcade-splash-duels';
let root: Root;
let errors: unknown[][] = [];

/** Lets time pass, a few frames at a time. */
async function pass(ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) await act(() => vi.advanceTimersByTimeAsync(Math.min(250, left)));
}
const at = (id: string): HTMLElement | null => document.querySelector(`[data-testid="${id}"]`);
const text = (): string => document.body.textContent ?? '';
async function until(what: string, ready: () => unknown, ms = 60_000): Promise<void> {
  for (let t = 0; !ready(); t += 250) {
    if (t > ms) throw new Error(`never saw ${what}; the page says: ${text().slice(0, 600)}`);
    await pass(250);
  }
}
const see = (id: string, ms?: number): Promise<void> => until(id, () => at(id), ms);
async function open(sub: string): Promise<void> {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  root = createRoot(document.body.appendChild(document.createElement('div')));
  go(HOME + sub);
  await act(async () => root.render(<StrictMode><App /><UiRoot /></StrictMode>));
  await pass(250);
}
async function press(el: Element | null | undefined): Promise<void> {
  if (!el) throw new Error(`nothing to press; the page says: ${text().slice(0, 600)}`);
  await act(async () => void el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
  await pass(250);
}
async function visibility(state: 'hidden' | 'visible'): Promise<void> {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
  await act(async () => void document.dispatchEvent(new Event('visibilitychange')));
  await pass(250);
}
const halves = (): SeriesHalfDoc[] => db.list('arcade-splash-duels.series').map((d) => d.data as SeriesHalfDoc);
const half = (): SeriesHalfDoc => halves().find((h) => db.get('arcade-splash-duels.series', `${h.sid}.${AVERY.id}`))!;
const posts = (): string[] => db.list('core.activity.2027-01').map((d) => String(d.data.text)).filter((t) => t.includes('best of five'));

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ now: NOON, toFake: ['Date', 'performance', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame'] });
  reset({ online: true });
  referee.reset();
  errors = [];
  vi.spyOn(console, 'error').mockImplementation((...line) => void errors.push(line));
  root = createRoot(document.body.appendChild(document.createElement('div')));
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.restoreAllMocks();
  expect(errors).toEqual([]);
});

describe('best of five', () => {
  /** One round from its countdown to my result. */
  async function playRound(lead: number): Promise<void> {
    await see('sd-intro', lead);
    await until('go', () => Date.now() >= (startAt ?? 0), lead + 1000);
    await act(async () => referee.go());
    await see('sd-play');
    await see('sd-waiting', 60_000);
  }
  let startAt: number | undefined;
  const count = async (lead: number): Promise<void> => {
    startAt = Date.now() + lead;
    await act(async () => referee.countdown(lead));
  };

  it('goes from the lineup to the series card, and writes one closed half and one line in the feed', async () => {
    await open('/live');
    await see('ak-live-lobby');
    await count(3500);
    await playRound(3500);
    expect(sent).toHaveLength(1);
    const { sid, order } = half();
    expect(order).toHaveLength(5);
    const taken = [BLAKE.id, AVERY.id, BLAKE.id, BLAKE.id];
    const theirs: SeriesHalfDoc = { ...half(), comfort: 'choppy', rounds: {} };
    for (const [i, winner] of taken.entries()) {
      if (i > 0) await playRound(5000);
      expect(mine).toHaveLength(i + 1);
      theirs.rounds = { ...theirs.rounds, [i]: { splash: order[i]!, points: winner === BLAKE.id ? 640 : 0, raw: 1, line: 'steady' } };
      // Blake is done, but the points stay off my screen until the round is closed.
      await act(async () => {
        blakeWrites('arcade-splash-duels.series', `${sid}.${BLAKE.id}`, structuredClone(theirs));
        referee.partnerDone(640);
      });
      expect(text()).not.toContain('640');
      startAt = Date.now() + 5000;
      await act(async () => referee.close(winner));
      await see('sd-split', 1000);
      expect(at('sd-split')!.dataset.outcome).toBe(winner === BLAKE.id ? 'b' : 'a');
      if (winner === BLAKE.id) await until('their points', () => text().includes('640'), 2000);
    }
    await see('sd-series', 5000);
    expect(at('sd-series')!.dataset).toMatchObject({ a: '1', b: '3' });
    expect(at('sd-table')!.querySelectorAll('tbody tr')).toHaveLength(4);
    expect(new Set(sent.map((e) => (e as { sid: string }).sid))).toEqual(new Set([sid]));
    expect(half()).toMatchObject({ closed: 'finished', sid });
    expect(Object.keys(half().rounds)).toHaveLength(4);
    expect(posts()).toEqual([expect.stringContaining('Blake takes the knot, 3 to 1')]);
    // A rematch is a new series with a clean slate.
    await press(at('sd-rematch'));
    await see('ak-live-lobby');
    await count(3500);
    await playRound(3500);
    expect(halves().filter((h) => !h.closed && h.sid !== sid)).toHaveLength(1);
  });

  it('starts an interrupted splash over with other prompts, on this phone only', async () => {
    await open('/live');
    await count(3500);
    await see('sd-intro');
    await pass(3500);
    await act(async () => referee.go());
    await see('sd-play');
    await pass(1500);
    await visibility('hidden');
    await pass(500);
    expect(at('sd-play')).toBeNull();
    await visibility('visible');
    await press(at('ak-resume'));
    await see('sd-play', 5000);
    await see('sd-waiting', 60_000);
    expect(mine).toHaveLength(1);
    expect(half().rounds[0]).toMatchObject({ again: 1 });
  });

  it('goes on with the lineup of the series it picks up', async () => {
    const order = ['tide-order', 'quick-paws', 'shell-count', 'heave-ho', 'number-nibbles'] as const;
    const old: SeriesHalfDoc = {
      v: 1, rulesVersion: 1, sid: 'old', startedAt: NOON - 3_600_000, updatedAt: NOON - 3_600_000, order: [...order], comfort: 'rolling',
      rounds: { 0: { splash: 'tide-order', points: 500, raw: 1, line: 'x' } },
    };
    await db.set('arcade-splash-duels.series', `old.${AVERY.id}`, old);
    await open('/');
    expect(at('sd-recent-list')).not.toBeNull();
    await open('/live');
    await act(async () => referee.close(AVERY.id));
    await see('sd-intro');
    expect(at('sd-intro')!.dataset.splash).toBe('quick-paws');
    expect(sent).toEqual([expect.objectContaining({ sid: 'old' })]);
  });
});

describe('the gauntlet', () => {
  it('plays three splashes, carries on after a reload, and counts once', async () => {
    await open('/gauntlet');
    await see('sd-lineup', 2000);
    await see('sd-between');
    const saves = () => db.list('arcade-splash-duels.saves').map((d) => d.data as GauntletSave);
    expect(saves()).toHaveLength(1);
    const { runId, lineup } = saves()[0]!;
    await open('/gauntlet');
    await see('sd-resume', 2000);
    expect(text()).toContain('Picking up at splash 2 of 3');
    await press(at('sd-carry-on'));
    await see('sd-play', 5000);
    expect(at('sd-play')!.dataset.splash).toBe(lineup[1]);
    await see('ak-results', 120_000);
    await pass(3000);
    expect(at('sd-gauntlet-table')!.querySelectorAll('tr')).toHaveLength(3);
    expect(db.get('arcade-kit.bests', `arcade-splash-duels.gauntlet3.${AVERY.id}`)!.data).toMatchObject({ runs: 1, rulesVersion: 1 });
    expect(db.get('core.wallet', 'wallet')!.data.shells).toBe(3);
    expect(saves()).toHaveLength(0);
    await press(at('ak-retry'));
    await see('sd-lineup', 2000);
    expect(saves()[0]!.runId).not.toBe(runId);
  });

  it('washes a splash out when the app goes to the background', async () => {
    await open('/gauntlet');
    await see('sd-play', 10_000);
    await pass(1000);
    await visibility('hidden');
    await visibility('visible');
    expect(at('sd-play')).toBeNull();
    await press(at('ak-resume'));
    await see('sd-intro', 3000);
    expect(text()).toContain(COPY.washed);
    await see('sd-play', 5000);
    expect((db.list('arcade-splash-duels.saves')[0]!.data as GauntletSave).again).toBe(2);
  });
});

describe('Pebble', () => {
  it('a best of five runs to its card and pays once', async () => {
    await open('/practice/series');
    for (let i = 0; i < 5 && !at('sd-series'); i++) {
      await see('sd-split');
      await press(at('sd-next'));
    }
    expect(at('sd-series')!.dataset.b).toBe('3');
    expect(halves()).toHaveLength(0);
    await pass(2000);
    expect(db.get('core.wallet', 'wallet')!.data.shells).toBe(3);
    expect(db.list('core.stats')).toHaveLength(1);
    expect(stats.get('arcade-splash-duels').me).toMatchObject({ plays: 1, modes: { 'bot-series': { plays: 1 } } });
    expect(db.get('arcade-kit.bests', `arcade-splash-duels.gauntlet3.${AVERY.id}`)).toBeUndefined();
  });
  it('is not found under an unknown address', async () => {
    await open('/practice/high-five');
    expect(at('sd-hero')).not.toBeNull();
  });
});

describe('the lobby', () => {
  it('offers other ways to play while the partner is away', async () => {
    reset({ online: false });
    await open('/');
    expect(at('ak-mode-live')!.textContent).toContain(COPY.modes.liveAway);
    await press(at('ak-mode-live')!.closest('button') ?? at('ak-mode-live'));
    expect(at('sd-away')).not.toBeNull();
  });
  it('works before anyone has joined', async () => {
    reset({ paired: false });
    await open('/');
    expect(at('sd-hero')).not.toBeNull();
    expect(at('sd-recent-list')).toBeNull();
    await open('/gauntlet');
    await see('sd-lineup', 2000);
  });
  it('sits out two splashes at most, and tells the other phone', async () => {
    await open('/');
    await press(at('sd-sitout')!.querySelector('button'));
    const toggle = (id: string) => at(`sd-sit-${id}`)!.querySelector('[role="switch"]') as HTMLButtonElement;
    await press(toggle('thumb-type'));
    await press(toggle('heave-ho'));
    expect(toggle('quick-paws').disabled).toBe(true);
    expect(db.get('arcade-splash-duels.prefs', AVERY.id)!.data.sitOut).toEqual(['thumb-type', 'heave-ho']);
    await press(toggle('heave-ho'));
    expect(toggle('quick-paws').disabled).toBe(false);
  });
});
