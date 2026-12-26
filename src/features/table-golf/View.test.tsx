// @vitest-environment happy-dom
// What taps do on the table, against the real card kit. The shell around them is played by a few lines of state.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_COMFORT, HIDDEN, type Seat } from '@/kits/table-core-kit';
import { REFUSED, TABLE, WHY } from './content';
import { scoreLines } from './report';
import { Bench, SCRIPTS, match, type Props } from './dev/Bench';
import { rememberHole } from './HoleCard';
import { game } from './rules';
import type { GolfState } from './rules';
import { fitTable } from './View';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// the test page only pretends to animate; without that, everything shows its end at once, as on an old phone
Reflect.deleteProperty(Element.prototype, 'animate');

// these tests wait for real timers, which a busy machine stretches
vi.setConfig({ testTimeout: 60_000 });

let root: Root;
let host: HTMLElement;
let log: [string, string | undefined][];
let problems: unknown[][];
let id = '';
let count = 0;

type Extra = { solo?: boolean; commitNo?: number };
const OFF: Partial<Props> = { comfort: { ...DEFAULT_COMFORT, speed: 'off' } };
const show = (state: GolfState, me: Seat = 0, over: Partial<Props> = {}, extra: Extra = {}): void =>
  act(() => root.render(<Bench id={id} state={state} me={me} over={over} {...extra} log={(what, detail) => log.push([what, detail])} />));
const mine = (n: number): HTMLElement => host.querySelector<HTMLElement>(`[data-tc-zone="grid-me"] [data-cell="${n}"]`)!;
const cell = (n: number): void => act(() => mine(n).click());
const spot = (which: 'stock' | 'pile'): HTMLElement => host.querySelector<HTMLElement>(`[data-spot="${which}"]`)!;
const tap = (which: 'stock' | 'pile'): void => act(() => spot(which).click());
const press = (name: string): void => act(() => [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === name)!.click());
const strip = (): string => host.querySelector('[data-strip]')!.textContent;
const said = (what: string): (string | undefined)[] => log.filter(([kind]) => kind === what).map(([, detail]) => detail);
const card = (): Element | null => host.querySelector('[data-hole-card]');
const rest = (ms: number): Promise<void> => act(() => new Promise<void>((done) => setTimeout(done, ms)));

beforeEach(() => {
  id = `golf-${count++}`;
  log = [];
  problems = [];
  localStorage.clear();
  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    if (!String(args[0]).includes('could not load')) problems.push(args);
  });
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  expect(problems).toEqual([]);
});

describe('choosing', () => {
  it('turns up two cards, in any order, and lets me change my mind', () => {
    show(match('first', 0).state);
    expect(strip()).toBe('Turn up any two of your cards.');
    cell(4);
    expect(mine(4).getAttribute('aria-pressed')).toBe('true');
    expect(said('propose')).toEqual([]);
    cell(1);
    expect(said('propose')).toEqual(['u14']);
    cell(3);
    expect(said('why')).toEqual([REFUSED.twoCards]);
    cell(4); // puts that one back, keeps the other
    expect(said('cancel')).toHaveLength(1);
    expect([1, 4].map((n) => mine(n).getAttribute('aria-pressed'))).toEqual(['true', 'false']);
    cell(0);
    expect(said('propose')).toEqual(['u14', 'u01']);
  });

  it('draws at once, and never for a tap on a card of mine', () => {
    show(match('first', 10).state);
    cell(0);
    expect(said('why')).toEqual([REFUSED.drawFirst]);
    expect(spot('stock').getAttribute('aria-label')).toBe(TABLE.stockName(35));
    tap('stock');
    expect(said('commit')).toEqual(['d']);
  });

  it('takes from the pile: lift, place, tap again', async () => {
    show(match('first', 10).state);
    tap('pile');
    expect(host.querySelector('[data-lifted]')).not.toBeNull();
    tap('pile'); // down again
    expect(host.querySelector('[data-lifted]')).toBeNull();
    tap('pile');
    cell(3);
    expect(said('propose')).toEqual(['t3']);
    expect(strip()).toBe('The six makes a matching column');
    cell(3); // too soon to be meant
    expect(said('commit')).toEqual([]);
    await rest(400);
    cell(3);
    expect(said('commit')).toEqual(['t3']);
  });

  it('swaps the drawn card, and only ever counts what everybody can see', () => {
    show(match('first', 3).state);
    cell(0);
    expect(strip()).toBe('Swaps a mystery card for the six');
    cell(2);
    expect(said('propose')).toEqual(['s0', 's2']);
    expect(strip()).toBe('Showing 15, would be 11');
    tap('stock');
    expect(said('why')).toEqual([REFUSED.alreadyDrawn]);
  });

  it('throws back: turn one up, leave them down, or keep it after all', () => {
    show(match('first', 3).state);
    tap('pile');
    press('Keep it');
    expect(host.querySelector('[data-strip="throw"]')).toBeNull();
    tap('pile');
    cell(1);
    expect(said('why')).toEqual([WHY.alreadyUpPick]);
    cell(4);
    expect(strip()).toBe('Turns up one of your mystery cards');
    expect(said('propose')).toEqual(['x4']);
    tap('pile'); // thinks better of it
    expect(said('cancel')).toHaveLength(1);
    tap('pile');
    press('Leave them down');
    expect(said('propose')).toEqual(['x4', 'x']);
  });

  it('offers no way round turning one up when the house rule says so', () => {
    show(match('first', 3, 0, { mustFlip: true }).state);
    tap('pile');
    expect([...host.querySelectorAll('[data-strip] button')].map((b) => b.textContent)).toEqual(['Keep it']);
  });

  it('the last turn: a banner, a frame, and a plain throw-back', () => {
    const { state } = match('first', 18);
    show(state, 1);
    expect(strip()).toBe('Last turn. Make it a good one.');
    expect(host.querySelector('[data-tc-zone="grid-me"]')!.getAttribute('data-outline')).toBe('last');
    show(game.apply(state, { t: 'draw' }, 1).state, 1);
    tap('pile');
    expect(said('propose')).toEqual(['x']);
    expect(host.querySelector('[data-strip="throw"]')).toBeNull();
  });

  it('warns before the card that closes', () => {
    show(match('first', 17).state);
    cell(4);
    expect(host.querySelector('[data-strip="warn"]')!.textContent).toContain('Robin');
  });

  it('says why nothing happens when it is not my go', () => {
    show(match('first', 4).state);
    cell(0);
    expect(said('propose')).toEqual(['d']); // the shell answers this one
    show(match('first', 1).state);
    cell(0);
    expect(said('why')).toEqual([WHY.waitingFor('Robin')]);
    expect(said('commit')).toEqual([]);
  });

  it('moves with the arrow keys', () => {
    show(match('first', 3).state);
    const key = (name: string): void => act(() => void document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true })));
    act(() => mine(0).focus());
    key('ArrowRight');
    key('ArrowDown');
    expect(document.activeElement).toBe(mine(4));
    key('ArrowDown');
    expect(document.activeElement).toBe(mine(4));
    expect([0, 1, 2, 3, 4, 5].filter((n) => mine(n).tabIndex === 0)).toEqual([4]);
  });
});

describe('secrets', () => {
  it('names no card that lies face down, and not what the other side has drawn', () => {
    const { state } = match('first', 5); // Robin has drawn
    show(state, 0);
    const words = [...host.querySelectorAll('[aria-label]')].map((el) => el.getAttribute('aria-label')!.toLowerCase()).join('\n');
    expect(host.querySelector('[data-held]')!.getAttribute('data-held')).toBe('theirs');
    expect(words).toContain(TABLE.heldTheirs('Robin').toLowerCase());
    // the hidden king of diamonds is under Robin's first card, and the queen of clubs is nowhere in sight
    expect(state.grids[1][0]).not.toBe(HIDDEN);
    expect(words).not.toContain('king of diamonds');
    expect(host.querySelectorAll('[data-tc-zone="grid-them"] [data-down]')).toHaveLength(4);
  });
});

describe('playing it back', () => {
  it.each([0, 1] as const)('shows every commit of a hole to seat %i and says so once', async (me) => {
    const total = SCRIPTS.first.moves.split(' ').length;
    for (let n = 0; n < total; n++) {
      const { state, next, after } = match('first', n, me);
      const before = said('played').length;
      show(state, me, { ...OFF, playing: next, interactive: false }, { commitNo: n });
      while (said('played').length === before) await rest(5);
      expect(said('played')).toHaveLength(before + 1);
      show(after, me, OFF, { commitNo: n + 1 });
    }
    expect(card()).not.toBeNull();
    expect([...host.querySelectorAll('[data-hole-strokes]')].map((el) => el.getAttribute('data-hole-strokes'))).toEqual(me === 0 ? ['5', '1'] : ['1', '5']);
  });

  it('plays the end of a hole step by step, column and all', async () => {
    const { state, next } = match('first', 18, 0);
    show(state, 0, { comfort: { ...DEFAULT_COMFORT, speed: 2 }, playing: next, interactive: false });
    while (strip() !== 'Hole 1: 5 to 1') await rest(50); // or the test times out
    expect(host.querySelectorAll('[data-tc-zone="grid-them"] [data-down]')).toHaveLength(0);
    while (!said('played').length) await rest(50);
    expect(said('played')).toHaveLength(1);
  });
});

describe('between holes', () => {
  const { state } = match('first', 19);

  it('shows the card once on a phone, and it survives a reload until it is put away', () => {
    show(state, 0, OFF, { solo: false });
    expect(card()).not.toBeNull();
    expect(host.querySelector('[data-hole-totals]')!.textContent).toBe('Sam 5 · Robin 1');
    act(() => root.unmount());
    root = createRoot(host);
    show(state, 0, OFF, { solo: false });
    expect(card()).not.toBeNull();
    press('On to hole 2');
    expect(card()).toBeNull();
    expect(strip()).toBe('Turn up any two of your cards.');
    act(() => root.unmount());
    root = createRoot(host);
    show(state, 0, OFF, { solo: false });
    expect(card()).toBeNull();
  });

  it('keeps the table under it still, and takes what happens meanwhile as read', async () => {
    show(state, 0, {}, { solo: false });
    cell(0);
    expect(log).toEqual([]);
    const theirs = game.apply(state, { t: 'up', cells: [0, 1] }, 1);
    show(state, 0, { playing: theirs.events, interactive: false }, { solo: false });
    await rest(5);
    expect(said('played')).toHaveLength(1);
    expect(card()).not.toBeNull();
  });

  it('is not shown again for holes finished before practice was opened, nor when the match is over', () => {
    show(state, 0, OFF, { solo: true });
    expect(card()).toBeNull();
    id = `${id}-over`;
    show(match('first', 19, 0, { holes: 1 }).state, 0, OFF, { solo: false });
    expect(card()).toBeNull();
    expect(strip()).toBe('Hole 1: 5 to 1');
  });

  it('remembers twenty matches', () => {
    let seen: Record<string, number> = {};
    for (let i = 0; i < 25; i++) seen = rememberHole(seen, `m${i}`, 1);
    seen = rememberHole(seen, 'm10', 2);
    expect(Object.keys(seen)).toHaveLength(20);
    expect(seen.m10).toBe(2);
    expect(seen.m4).toBeUndefined();
  });
});

describe('the rest', () => {
  it('draws a match that was put aside or called off, with nothing to tap', () => {
    for (const phase of ['shelved', 'over'] as const) {
      show(match('first', 19).state, 0, { ...OFF, phase, interactive: false }, { solo: false });
      expect(card()).toBeNull();
      expect(host.querySelectorAll('button')).toHaveLength(0);
    }
  });

  it('shows five under from the first screen', () => {
    const { state } = match('first', 0, 0, {}, true);
    expect(game.scores!(state)).toEqual([-5, 0]);
    expect(scoreLines(state)[0]!.values).toEqual(['−5', '0']);
  });

  it('leaves my cards at least 51 px wide on the smallest table, and never outgrows it', () => {
    expect(fitTable(328).width).toBeGreaterThanOrEqual(51);
    expect(fitTable(436).width).toBeGreaterThanOrEqual(76);
  });
});
