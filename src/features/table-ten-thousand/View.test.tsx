// @vitest-environment happy-dom
// The table against hand-made props: what a tap means in every state, what becomes of a pick, and that no value of a
// roll of mine is ever drawn before the server has it.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ViewProps } from '@/kits/table-shell-kit';
import type { TenEvent, TenMove, TenState } from './rules';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
const fx = vi.hoisted(() => ({ play: vi.fn(), celebrate: vi.fn(), float: vi.fn(), reduced: false }));
vi.mock('@/core/fx', async (original) => ({
  ...(await original<object>()), sfx: { play: fx.play, tone: vi.fn(), noise: vi.fn() }, celebrate: fx.celebrate, floatText: fx.float, useReducedMotion: () => fx.reduced,
  haptics: { tap: vi.fn(), light: vi.fn(), medium: vi.fn(), success: vi.fn() },
}));
// happy-dom's animations reject when they are cancelled; the dice only need something to stop
vi.mock('motion/react', async (original) => ({ ...(await original<object>()), animate: () => ({ cancel: vi.fn(), stop: vi.fn() }) }));
const COMFORT = { confirm: 'auto', speed: 1 as 1 | 'off', leftHanded: false, diceSkin: 'pebble' };
vi.mock('@/kits/table-core-kit', async (original) => ({ ...(await original<object>()), useComfort: () => [COMFORT, vi.fn()] }));

const { View } = await import('./View');
const { CLASSIC, game } = await import('./rules');

type Props = ViewProps<TenState, TenMove, TenEvent>;
let root: Root;
let box: HTMLElement;
let props: Props;
const calls = { propose: vi.fn(), cancel: vi.fn(), why: vi.fn(), say: vi.fn(), onPlayed: vi.fn() };

function tray(text: string, patch: Partial<TenState> = {}): TenState {
  const slots = text.split(' ');
  return {
    ...game.setup(CLASSIC, { seed: 'tray', n: 0 }, { firstSeat: 0 }), phase: 'pick', rollNo: 3,
    dice: slots.map((t) => Number(t.replace(/\D/g, ''))), locked: slots.map((t) => t.startsWith('[')), ...patch,
  };
}

const FIRST: object = { ghost: null, hint: null, comfort: COMFORT, hints: true, names: ['Sam', 'Robin'], lastEvents: null, policyFor: () => 'preview', proposed: null, legal: [] };
const SESSION: object = { mode: 'partner', busy: false, online: true };
type Over = Partial<Omit<Props, 'session'>> & { mode?: string; busy?: boolean; online?: boolean };
/** Keeps the props of the last render, as the shell does, and changes only what is given. */
function show(over: Over): void {
  const { mode, busy, online, ...rest } = over;
  const session = { ...SESSION, ...props?.session, ...(mode ? { mode } : {}), ...(busy === undefined ? {} : { busy }), ...(online === undefined ? {} : { online }) };
  const view = rest.view ?? props.view;
  const me = rest.me ?? props?.me ?? 0;
  const playing = rest.playing === undefined ? props?.playing ?? null : rest.playing;
  const open = !view.over && view.turn === me && !session.busy && !playing;
  props = {
    ...FIRST, ...props, phase: view.over ? 'over' : open ? 'play' : 'waiting', ...calls, ...rest, session, view, me, playing, interactive: rest.interactive ?? open,
  } as unknown as Props;
  act(() => root.render(<View {...props} />));
}
const one = (sel: string): HTMLElement | null => box.querySelector<HTMLElement>(sel);
const die = (n: number): HTMLElement => box.querySelectorAll<HTMLElement>('[data-slot] button')[n - 1]!;
const values = (): string => [...box.querySelectorAll('[data-slot]')].map((el) => el.getAttribute('data-value')).join('');
const pressed = (): number[] => [1, 2, 3, 4, 5, 6].filter((n) => die(n).getAttribute('aria-pressed') === 'true');
const button = (name: RegExp): HTMLButtonElement | undefined =>
  [...box.querySelectorAll('button')].find((b) => name.test(b.getAttribute('aria-label') ?? b.textContent ?? ''));
const rollButton = (): HTMLButtonElement => button(/^Roll/)!;
const tap = (el: HTMLElement | undefined): void => act(() => el!.click());
const text = (sel: string): string => one(sel)?.textContent ?? '';
/** In small steps: React draws only when an `act` ends, and the dice start tumbling once they are drawn. */
const wait = async (ms: number): Promise<void> => {
  for (let left = ms; left > 0; left -= 50) await act(async () => { await vi.advanceTimersByTimeAsync(Math.min(50, left)); });
};
const bank = (...slots: number[]): TenMove => ({ t: 'bank', keep: slots.map((n) => n - 1) });

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  for (const f of [fx.play, fx.celebrate, fx.float, ...Object.values(calls)]) f.mockClear();
  fx.reduced = false;
  COMFORT.speed = 1;
  props = undefined as unknown as Props;
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
});
afterEach(() => {
  act(() => root.unmount());
  box.remove();
  vi.useRealTimers();
});

describe('picking', () => {
  it('a tap grows the pick to a whole set and lines up the bank', () => {
    show({ view: tray('4 4 1 4 5 2') });
    tap(die(1));
    expect(calls.propose).toHaveBeenLastCalledWith(bank(1, 2, 4));
    show({ proposed: bank(1, 2, 4) });
    expect(pressed()).toEqual([1, 2, 4]);
    expect(text('[data-breakdown]')).toBe('Three 4s: 400');
    expect(one('[data-basket]')!.dataset.basket).toBe('400');
    expect(text('[data-sea]')).toContain('3 dice left');
    expect(text('[data-sea]')).toContain('Rough 28%');
    expect(rollButton().textContent).toContain('Roll 3 dice');
    expect(text('[data-aloud]')).toBe('Basket 400. Three dice left, rough, 28 percent.');
  });

  it('a second tap takes a die out again and never plays anything', () => {
    show({ view: tray('5 5 2 3 4 6') });
    tap(die(1));
    show({ proposed: bank(1) });
    tap(die(1));
    expect(calls.cancel).toHaveBeenCalledTimes(1);
    show({ proposed: null });
    expect(pressed()).toEqual([]);
    expect(calls.propose.mock.calls.every(([m, o]) => m.t === 'bank' && !o?.direct)).toBe(true);
  });

  it('says why a die is not on offer', () => {
    show({ view: tray('[1] 5 3 4 4 6', { pot: 100 }) });
    tap(die(3));
    expect(calls.why).toHaveBeenLastCalledWith("A lone 3 doesn't score. It needs two more 3s from this roll.");
    tap(die(4));
    expect(calls.why).toHaveBeenLastCalledWith("Two 4s don't score yet. A third from this roll would.");
    tap(die(1));
    expect(calls.why).toHaveBeenLastCalledWith("That one's already in the basket.");
    expect(pressed()).toEqual([]);
    expect(calls.propose).not.toHaveBeenCalled();
  });

  it('takes all that scores with one button, and puts it back with the same one', () => {
    show({ view: tray('[1] 5 5 4 4 6', { pot: 100 }) });
    tap(button(/^Pick all/));
    show({ proposed: bank(2, 3) });
    expect(pressed()).toEqual([2, 3]);
    expect(text('[data-breakdown]')).toBe('100 + 100 picked');
    tap(button(/^Clear pick/));
    expect(pressed()).toEqual([]);
  });

  it('six dice make fresh ones', () => {
    show({ view: tray('2 2 3 3 4 4') });
    tap(button(/^Pick all/));
    expect(rollButton().textContent).toContain('Roll 6 fresh dice');
    expect(text('[data-sea]')).toContain('All six! Fresh dice next');
    expect(text('[data-sea]')).toContain('Calm 2%');
  });

  it('asks for more on the last turn and offers no bank', () => {
    show({ view: tray('5 2 2 3 4 6', { final: 1, scores: [4850, 5150], opened: [true, true] }) });
    expect(text('[data-line]')).toBe('You need more than 5,150.');
    expect(one('[data-last-turn]')).not.toBeNull();
    tap(die(1));
    expect(calls.propose).not.toHaveBeenCalled();
    expect(calls.cancel).toHaveBeenCalled();
    expect(pressed()).toEqual([1]);
    expect(text('[data-breakdown]')).toBe('Needs 250 more to bank');
  });

  it('keeps the numbers to itself when hints are off, and keeps the words', () => {
    show({ view: tray('5 2 2 3 4 6'), hints: false });
    tap(die(1));
    expect(text('[data-sea]')).toContain('Light chop');
    expect(text('[data-sea]')).not.toContain('%');
  });
});

describe('what becomes of a pick', () => {
  const start = (): void => {
    show({ view: tray('5 5 2 3 4 6') });
    tap(die(1));
    show({ proposed: bank(1) });
  };
  it('Undo empties it', () => {
    start();
    show({ proposed: null });
    expect(pressed()).toEqual([]);
  });
  it('stays while a bank is on its way, and is gone when an Undo brings the same roll back', () => {
    start();
    const before = props.view;
    show({ proposed: null, interactive: false, busy: true });
    expect(pressed()).toEqual([1]);
    show({ view: game.apply(before, bank(1), 0).state, busy: false });
    show({ view: before });
    expect(pressed()).toEqual([]);
  });
  it('comes back with a bank that waits for the connection', () => {
    start();
    show({ proposed: null, interactive: false, busy: true });
    show({ proposed: bank(1), busy: false, online: false });
    expect(pressed()).toEqual([1]);
  });
  it('a roll that was held is not left lying about: the bank takes its place', () => {
    start();
    tap(rollButton());
    expect(calls.propose).toHaveBeenLastCalledWith({ t: 'roll', keep: [0] }, { direct: true });
    show({ proposed: null, interactive: false, busy: true });
    calls.propose.mockClear();
    show({ proposed: { t: 'roll', keep: [0] }, busy: false, online: false });
    expect(calls.propose.mock.calls).toEqual([[bank(1)]]);
    show({ proposed: bank(1) });
    expect(pressed()).toEqual([1]);
    expect(calls.propose).toHaveBeenCalledTimes(1);
  });
  it('a held opening roll is dropped', () => {
    show({ view: tray('0 0 0 0 0 0', { phase: 'roll', rollNo: 0 }) });
    tap(rollButton());
    show({ interactive: false, busy: true });
    show({ proposed: { t: 'roll', keep: [] }, busy: false, online: false });
    expect(calls.cancel).toHaveBeenCalledTimes(1);
  });
});

describe('rolling', () => {
  it('without a pick explains itself, and does not hold up the roll that follows', () => {
    show({ view: tray('5 5 2 3 4 6') });
    tap(rollButton());
    expect(calls.why).toHaveBeenLastCalledWith('Set aside at least one die that scores first.');
    expect(calls.propose).not.toHaveBeenCalled();
    tap(die(1));
    show({ proposed: bank(1) });
    tap(rollButton());
    expect(calls.propose).toHaveBeenLastCalledWith({ t: 'roll', keep: [0] }, { direct: true });
  });

  it('shows no value of my roll before it is accepted, not even to a screen reader', async () => {
    const before = tray('5 5 2 3 4 6', { cur: { seed: 'secret', n: 0 } });
    const roll: TenMove = { t: 'roll', keep: [0] };
    const { state, events } = game.apply(before, roll, 0);
    show({ view: before });
    tap(die(1));
    show({ proposed: bank(1) });
    tap(rollButton());
    show({ proposed: null, interactive: false, busy: true });
    // the session already knows; the View must not look
    (props.session as { view: TenState }).view = state;
    show({});
    await wait(3000);
    expect(values()).toBe('552346');
    expect(box.innerHTML).toContain('die 2, showing 5');
    expect(pressed()).toEqual([1]);
    show({ busy: false, playing: events });
    await wait(300);
    expect(values()).toBe(state.dice.join(''));
    await wait(4000);
    expect(calls.onPlayed).toHaveBeenCalledTimes(1);
  });

  it('is closed without a signal, with a kind line, while practice does not care', () => {
    show({ view: tray('5 5 2 3 4 6'), online: false });
    expect(rollButton().disabled).toBe(true);
    expect(text('[data-roll]')).toContain('No signal just now. The dice will wait right here.');
    show({ mode: 'solo' });
    expect(rollButton().disabled).toBe(false);
  });
});

describe('the other side', () => {
  it('sees which dice are being eyed, and what is at stake in words', () => {
    show({ view: tray('[1] 5 5 4 4 6', { pot: 450 }), me: 1, ghost: bank(2, 3) });
    expect(box.querySelectorAll('[data-ghost]')).toHaveLength(2);
    expect(text('[data-line]')).toBe('Sam is mid-turn with 450 in the basket.');
    expect(one('[data-roll]')!.className).toContain('invisible');
    expect(button(/^Pick all/)).toBeUndefined();
    tap(die(2));
    expect(calls.why).toHaveBeenLastCalledWith("It isn't your go just now.");
    expect(calls.propose).not.toHaveBeenCalled();
  });
});

describe('playback', () => {
  const wave = (): { before: TenState; state: TenState; events: TenEvent[] } => {
    for (let k = 0; ; k++) {
      const before = tray('[1] [1] [1] 5 2 3', { pot: 1000, cur: { seed: `w${k}`, n: 0 } });
      const { state, events } = game.apply(before, { t: 'roll', keep: [3] }, 0);
      if (events.at(-1)!.t === 'bust') return { before, state, events };
    }
  };

  it('a bust: the dice land, the wave crosses, the basket is empty, once', async () => {
    const { before, state, events } = wave();
    show({ view: before, playing: events });
    await wait(300);
    expect(one('[data-wave]')).toBeNull();
    await wait(1500);
    expect(one('[data-wave]')).not.toBeNull();
    expect(one('[data-basket]')!.dataset.basket).toBe('0');
    expect(text('[data-line]')).toContain('1,050');
    await wait(1000);
    expect(calls.onPlayed).toHaveBeenCalledTimes(1);
    const last = text('[data-line]');
    show({ view: state, playing: null });
    expect(text('[data-line]')).toBe(last);
    expect(values()).toBe(state.dice.join(''));
    expect(fx.play.mock.calls.filter(([n]) => n === 'splash')).toHaveLength(1);
  });

  it('a big set gets its plate, and stars when it happens in front of us', async () => {
    const before = tray('1 1 1 2 3 4');
    const { events } = game.apply(before, bank(1, 2, 3), 0);
    show({ view: before, playing: events, me: 1 });
    await wait(50);
    expect(text('[data-plate]')).toBe('Three 1s!');
    expect(fx.celebrate).toHaveBeenCalledTimes(1);
    await wait(2000);
    expect(one('[data-plate]')).toBeNull();
    expect(fx.float).toHaveBeenCalledWith('+1,000', expect.anything(), expect.anything());
    expect(calls.onPlayed).toHaveBeenCalledTimes(1);
  });

  it('a replay shows the plate without the stars', async () => {
    const before = tray('1 1 1 2 3 4');
    show({ view: before, playing: game.apply(before, bank(1, 2, 3), 0).events, me: 1, phase: 'catchup' });
    await wait(50);
    expect(one('[data-plate]')).not.toBeNull();
    expect(fx.celebrate).not.toHaveBeenCalled();
  });

  it('reaching the target unrolls the last turn', async () => {
    const before = tray('1 1 1 2 3 4', { scores: [4500, 4000] });
    const { state, events } = game.apply(before, bank(1, 2, 3), 0);
    show({ view: before, playing: events });
    await wait(800);
    expect(one('[data-last-turn]')).not.toBeNull();
    await wait(1000);
    show({ view: state, playing: null });
    expect(text('[data-line]')).toBe("You're past 5,000. Robin gets one last turn.");
  });

  it('without motion there is no wave, and with speed off it is over at once', async () => {
    fx.reduced = true;
    const { before, events } = wave();
    show({ view: before, playing: events });
    await wait(1500);
    expect(one('[data-basket]')!.dataset.basket).toBe('0');
    expect(one('[data-wave]')).toBeNull();
    await wait(2000);
    fx.reduced = false;
    COMFORT.speed = 'off';
    calls.onPlayed.mockClear();
    show({ playing: [...events] });
    await wait(100);
    expect(calls.onPlayed).toHaveBeenCalledTimes(1);
  });

  it('a skip silences what is left', async () => {
    const { before, state, events } = wave();
    show({ view: before, playing: events });
    await wait(100);
    show({ view: state, playing: null });
    await wait(4000);
    expect(fx.play).not.toHaveBeenCalledWith('splash', expect.anything());
    expect(one('[data-wave]')).toBeNull();
  });
});
