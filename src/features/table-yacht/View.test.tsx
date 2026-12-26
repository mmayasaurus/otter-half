// @vitest-environment happy-dom
// The table against hand-made props: what a tap means in every state, what survives a commit of the other player, and
// that no value of a roll of mine is ever drawn before the server has it.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ViewProps } from '@/kits/table-shell-kit';
import type { Hand, YachtEvent, YachtMove, YachtState } from './rules';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
const fx = vi.hoisted(() => ({ play: vi.fn(), celebrate: vi.fn(), reduced: false }));
vi.mock('@/core/fx', async (original) => ({
  ...(await original<object>()), sfx: { play: fx.play, tone: vi.fn(), noise: vi.fn() }, celebrate: fx.celebrate, useReducedMotion: () => fx.reduced,
  haptics: { tap: vi.fn(), light: vi.fn(), medium: vi.fn(), success: vi.fn() },
}));
// happy-dom's animations reject when they are cancelled; the dice only need something to stop
vi.mock('motion/react', async (original) => ({ ...(await original<object>()), animate: () => ({ cancel: vi.fn(), stop: vi.fn() }) }));
const COMFORT = { confirm: 'preview', speed: 1 as 1 | 'off', leftHanded: false, diceSkin: 'pebble' };
vi.mock('@/kits/table-core-kit', async (original) => ({ ...(await original<object>()), useComfort: () => [COMFORT, vi.fn()] }));
vi.mock('./best', () => ({ useBest: () => ({ stored: 241, here: null }) }));
Element.prototype.animate = (() => ({ cancel: vi.fn() })) as unknown as Element['animate'];

const { View } = await import('./View');
const { after, emptyHand, game } = await import('./rules');
const { STATUS, WHY } = await import('./content');

type Props = ViewProps<YachtState, YachtMove, YachtEvent>;
let root: Root;
let box: HTMLElement;
let props: Props;
const calls = { propose: vi.fn(), cancel: vi.fn(), why: vi.fn(), say: vi.fn(), onPlayed: vi.fn() };

const START = game.setup({ card: 'full', play: 'duel' }, { seed: 'view', n: 0 }, { firstSeat: 0 });
const hand = (dice: string, rolls: 1 | 2 | 3, kept = '00000'): Hand => ({ dice: [...dice].map(Number), rolls, kept });
const at = (mine: Hand, patch: Partial<YachtState> = {}): YachtState => ({ ...START, hands: [mine, START.hands[1]], ...patch });
const full = (value: number): number[] => Array.from({ length: 13 }, () => value);

const SESSION = {
  mode: 'partner', busy: false, online: true, matchId: 'm1', commitNo: 4, toMove: 'both', history: () => Promise.resolve([]),
  seats: [{ who: 'a', name: 'Sam', otter: { base: 'river' } }, { who: 'b', name: 'Robin', otter: { base: 'river' } }],
};
const FIRST: object = { ghost: null, hint: null, comfort: COMFORT, hints: true, names: ['Sam', 'Robin'], lastEvents: null, proposed: null };
type Over = Partial<Omit<Props, 'session'>> & { session?: object };
/** Keeps the props of the last render, as the shell does, and changes only what is given. */
function show(over: Over): void {
  const session = { ...SESSION, ...props?.session, ...over.session };
  const view = over.view ?? props.view;
  const me = over.me ?? props?.me ?? 0;
  const playing = over.playing === undefined ? props?.playing ?? null : over.playing;
  const finished = view.cards.every((c) => c.every((v) => v !== null));
  const legal = game.legalMoves(view, me);
  const open = !finished && !session.busy && !playing && legal.length > 0;
  props = {
    ...FIRST, ...props, phase: finished ? 'over' : open ? 'play' : 'waiting', ...calls, ...over, session, view, me, playing, interactive: over.interactive ?? open, legal: open ? legal : [],
  } as unknown as Props;
  act(() => root.render(<View {...props} />));
}
const one = (sel: string): HTMLElement => box.querySelector<HTMLElement>(sel)!;
const die = (n: number): HTMLElement => one(`[data-tray] [data-slot="${n}"] button`);
const drawer = (b: number): HTMLElement => one(`[data-box="${b}"]`);
const values = (): string => [...box.querySelectorAll('[data-tray] [data-slot]')].map((el) => el.getAttribute('data-value')).join('');
const held = (): string => [0, 1, 2, 3, 4].map((n) => (die(n).getAttribute('aria-pressed') === 'true' ? 1 : 0)).join('');
const roll = (): HTMLButtonElement => one('[data-roll] button') as HTMLButtonElement;
const tap = (el: HTMLElement): void => act(() => el.click());
const line = (): string => one('[data-line]').textContent ?? '';
/** In small steps: React draws only when an `act` ends, and the dice start tumbling once they are drawn. */
const wait = async (ms: number): Promise<void> => {
  for (let left = ms; left > 0; left -= 50) await act(async () => { await vi.advanceTimersByTimeAsync(Math.min(50, left)); });
};

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  for (const f of [fx.play, fx.celebrate, ...Object.values(calls)]) f.mockClear();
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

describe('before the first roll', () => {
  it('offers Roll and explains everything else', () => {
    show({ view: START });
    expect(values()).toBe('00000');
    expect(line()).toBe('Turn 1 of 13');
    expect(roll().textContent).toBe('Roll');
    tap(drawer(8));
    expect(calls.why).toHaveBeenLastCalledWith(WHY.rollFirst);
    tap(die(0));
    expect(calls.why).toHaveBeenCalledTimes(2);
    expect(calls.propose).not.toHaveBeenCalled();
    tap(roll());
    expect(calls.propose).toHaveBeenCalledWith({ t: 'roll', keep: '00000' }, { direct: true });
  });
});

describe('holding and choosing', () => {
  it('sends what is held, in slot order', () => {
    show({ view: at(hand('62635', 1)) });
    tap(die(0));
    tap(die(2));
    expect(held()).toBe('10100');
    expect(calls.propose).not.toHaveBeenCalled();
    tap(roll());
    expect(calls.propose).toHaveBeenLastCalledWith({ t: 'roll', keep: '10100' }, { direct: true });
  });

  it('starts the next throw with the same dice held', () => {
    show({ view: at(hand('62645', 2, '10100')) });
    expect(held()).toBe('10100');
    expect(roll().textContent).toContain('1 left');
  });

  it('five held dice leave nothing to roll', () => {
    show({ view: at(hand('62635', 1)) });
    for (const n of [0, 1, 2, 3, 4]) tap(die(n));
    expect(roll().disabled || roll().getAttribute('aria-disabled') === 'true').toBe(true);
    expect(line()).toBe(WHY.allKept);
  });

  it('every open drawer shows its worth; a tap chooses one, a second tap lets go', () => {
    show({ view: at(hand('33366', 2)) });
    expect(drawer(2).dataset.preview).toBe('9');
    expect(drawer(8).dataset.preview).toBe('25');
    expect(drawer(10).dataset.preview).toBe('0');
    tap(drawer(8));
    expect(calls.propose).toHaveBeenLastCalledWith({ t: 'score', box: 8 });
    show({ proposed: { t: 'score', box: 8 } });
    expect(drawer(8).getAttribute('aria-pressed')).toBe('true');
    expect(line()).toBe(STATUS.chosen(25, 8));
    tap(drawer(10));
    show({ proposed: { t: 'score', box: 10 } });
    expect(line()).toBe(STATUS.chosenZero(10));
    expect(drawer(8).getAttribute('aria-pressed')).toBe('false');
    tap(drawer(10));
    expect(calls.cancel).toHaveBeenCalledTimes(1);
    show({ proposed: null });
    expect(drawer(10).getAttribute('aria-pressed')).toBe('false');
  });

  it('letting go in the bar empties the choice and keeps the holds', () => {
    show({ view: at(hand('33366', 2)) });
    tap(die(1));
    tap(drawer(8));
    show({ proposed: { t: 'score', box: 8 } });
    show({ proposed: null });
    expect(drawer(8).getAttribute('aria-pressed')).toBe('false');
    expect(held()).toBe('01000');
  });

  it('a filled drawer says what is in it', () => {
    show({ view: at(hand('33366', 2), { cards: [[...START.cards[0]!.slice(0, 8), 25, null, null, null, null], START.cards[1]!] }) });
    tap(drawer(8));
    expect(calls.why).toHaveBeenLastCalledWith(WHY.fullOf(25, 8));
    expect(drawer(8).dataset.score).toBe('25');
  });

  it('what the partner does in the meantime touches neither holds nor choice', () => {
    const view = at(hand('33366', 2));
    show({ view });
    tap(die(1));
    tap(drawer(8));
    show({ proposed: { t: 'score', box: 8 } });
    show({ view: { ...view, hands: [view.hands[0], hand('55123', 1)] } });
    expect(held()).toBe('01000');
    expect(drawer(8).getAttribute('aria-pressed')).toBe('true');
    expect(one('[data-strip]').dataset.strip).toBe('roll');
    expect(calls.cancel).not.toHaveBeenCalled();
  });
});

describe('a roll on its way', () => {
  it('shows no new value until the commit is in, then plays it', async () => {
    const before = at(hand('62635', 1));
    show({ view: before });
    tap(die(0));
    tap(roll());
    show({ session: { busy: true } });
    await wait(1500);
    expect(values()).toBe('62635');
    expect(roll().getAttribute('aria-busy')).toBe('true');
    expect(line()).toBe('');
    const e: YachtEvent = { t: 'roll', seat: 0, dice: [6, 1, 1, 1, 1], kept: [true, false, false, false, false] };
    show({ session: { busy: false }, playing: [e] });
    await wait(200);
    expect(one('[data-tray]').dataset.rolls).toBe('1');
    expect(drawer(5).dataset.preview).toBe('12'); // still the old dice
    await wait(3000);
    expect(calls.onPlayed).toHaveBeenCalledTimes(1);
    show({ view: after(before, e), playing: null });
    expect(values()).toBe('61111');
    expect(held()).toBe('10000');
    expect(drawer(7).dataset.preview).toBe('10');
    expect(one('[data-aloud]').textContent).toBe('Best open drawer: Three alike, 10.');
  });

  it('a refused roll leaves the old dice on the table', () => {
    show({ view: at(hand('62635', 1)) });
    tap(roll());
    show({ session: { busy: true } });
    show({ session: { busy: false } });
    expect(values()).toBe('62635');
    expect(roll().getAttribute('aria-busy')).not.toBe('true');
    tap(roll());
    expect(calls.propose).toHaveBeenCalledTimes(2);
  });

  it('a roll that waits for the connection is dropped, and nothing is thrown by itself', () => {
    show({ view: at(hand('62635', 1)) });
    tap(roll());
    show({ session: { busy: true } });
    show({ session: { busy: false, online: false }, proposed: { t: 'roll', keep: '00000' } });
    expect(calls.cancel).toHaveBeenCalledTimes(1);
    expect(line()).toBe('No signal just now. The dice will wait right here.');
    expect(values()).toBe('62635');
  });

  it('a chosen score that waits for the connection stays chosen', () => {
    show({ view: at(hand('33366', 2)) });
    tap(drawer(8));
    show({ proposed: null, session: { busy: true } });
    show({ proposed: { t: 'score', box: 8 }, session: { busy: false, online: false } });
    expect(drawer(8).getAttribute('aria-pressed')).toBe('true');
    expect(calls.cancel).not.toHaveBeenCalled();
  });
});

describe('scoring', () => {
  it('plays into the drawer, says the total, and Undo brings the dice back with their holds', async () => {
    const before = at(hand('33366', 2, '11100'));
    show({ view: before });
    const e: YachtEvent = { t: 'score', seat: 0, box: 8, dice: [3, 3, 3, 6, 6], points: 25 };
    show({ playing: [e] });
    await wait(1200);
    expect(calls.onPlayed).toHaveBeenCalledTimes(1);
    show({ view: after(before, e), playing: null });
    expect(values()).toBe('00000');
    expect(drawer(8).dataset.score).toBe('25');
    expect(one('[data-aloud]').textContent).toBe('Your total is 25.');
    show({ view: before });
    expect(values()).toBe('33366');
    expect(held()).toBe('11100');
    expect(drawer(8).getAttribute('aria-pressed')).toBe('false');
  });

  it('fifty is celebrated once; a drawer given up gets its limpet', async () => {
    const before = at(hand('66666', 2));
    show({ view: before });
    const e: YachtEvent = { t: 'score', seat: 0, box: 11, dice: [6, 6, 6, 6, 6], points: 50 };
    show({ playing: [e] });
    await wait(1200);
    expect(fx.celebrate).toHaveBeenCalledTimes(1);
    const next: YachtState = { ...after(before, e), hands: [hand('11234', 3), START.hands[1]] };
    show({ view: next, playing: null });
    const zero: YachtEvent = { t: 'score', seat: 0, box: 10, dice: [1, 1, 2, 3, 4], points: 0 };
    show({ playing: [zero] });
    await wait(1200);
    show({ view: after(next, zero), playing: null });
    expect(drawer(10).querySelector('[data-limpet]')).not.toBeNull();
    expect(fx.celebrate).toHaveBeenCalledTimes(1);
  });

  it('with motion off it is over at once', async () => {
    COMFORT.speed = 'off';
    show({ view: at(hand('33366', 2)) });
    show({ playing: [{ t: 'score', seat: 0, box: 8, dice: [3, 3, 3, 6, 6], points: 25 }] });
    await wait(50);
    expect(calls.onPlayed).toHaveBeenCalledTimes(1);
  });
});

describe('with keys', () => {
  it('one stop for the chest, arrows inside it, over the bonus and down to the total', () => {
    show({ view: at(hand('33366', 2)) });
    const press = (key: string): void => act(() => { document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); });
    expect(box.querySelectorAll('[data-chest] [tabindex="0"]')).toHaveLength(1);
    act(() => drawer(2).focus());
    press('ArrowDown'); // the bonus lies between Threes and Full house
    expect(document.activeElement).toBe(drawer(8));
    press('ArrowRight');
    press('ArrowDown');
    expect(document.activeElement).toBe(one('[data-total]'));
    press('ArrowLeft');
    expect(document.activeElement).toBe(drawer(12));
    expect(box.querySelectorAll('[data-chest] [tabindex="0"]')).toHaveLength(1);
  });
});

describe('two cards, two paces', () => {
  it('my card full, theirs not: an otter instead of dice', () => {
    show({ view: { ...START, cards: [full(10), START.cards[1]!] }, interactive: false });
    expect(one('[data-waiting]').textContent).toContain('Robin');
    expect(one('[data-tray]')).toBeNull();
  });

  it('in practice the Tide plays in the big tray, and nothing there is mine to tap', () => {
    const view: YachtState = { ...START, pace: 'turns', hands: [emptyHand(), hand('55123', 1)] };
    show({ view, session: { mode: 'solo', toMove: 1 }, names: ['Sam', 'The Tide'], interactive: false });
    expect(one('[data-tray]').dataset.tray).toBe('theirs');
    expect(values()).toBe('55123');
    expect(line()).toBe('The Tide has the dice.');
    expect(drawer(4).dataset.preview).toBeUndefined();
    tap(die(0));
    expect(calls.why).toHaveBeenLastCalledWith(WHY.notYou);
    expect(one('[data-strip]').textContent).toContain('your best 241');
  });

  it('finished: totals, a line to remember and the turns', () => {
    show({ view: { ...START, cards: [full(10), full(5)], log: [[0, 8, 33366, 25], [1, 0, 11234, 2]] } });
    expect(one('[data-finished]')).not.toBeNull();
    expect(one('[data-final="0"]').textContent).toBe('130');
    expect(one('[data-turn-row="1"]').textContent).toContain('Full house');
    expect(one('[data-tray]')).toBeNull();
  });
});
