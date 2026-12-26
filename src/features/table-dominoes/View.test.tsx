// @vitest-environment happy-dom
// What taps do on the table. The shell around it is played by a few lines of state (dev/Bench.tsx).
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_COMFORT, HIDDEN, type Seat } from '@/kits/table-core-kit';
import { CARD, HEADLINES, PAGES, headline } from './content';
import { coach, def, presets, ruleSpecs } from './def';
import { Bench, V1, begin, crowded, play, upTo, type Props } from './dev/Bench';
import { CLASSIC, game } from './rules';
import type { DominoEvent, DominoState } from './rules';
import { headlineFor } from './RoundCard';
import { idOf } from './tiles';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
Reflect.deleteProperty(Element.prototype, 'animate');

const TO50 = { ...CLASSIC, target: 50 as const };
let root: Root;
let host: HTMLElement;
let log: [string, string | undefined][];
let problems: unknown[][];

const show = (state: DominoState, me: Seat = 0, over: Partial<Props> = {}): void => act(() => root.render(<Bench state={state} me={me} over={over} log={(what, detail) => log.push([what, detail])} />));
const q = (selector: string): HTMLElement => {
  const el = host.querySelector<HTMLElement>(selector);
  if (!el) throw new Error(`nothing matches ${selector}`);
  return el;
};
const has = (selector: string): boolean => host.querySelector(selector) !== null;
const tap = (tile: number): void => act(() => q(`button[data-tile="${tile}"]`).click());
const press = (name: string | RegExp): void => act(() => {
  const found = [...host.querySelectorAll('button')].find((b) => (typeof name === 'string' ? b.textContent.trim() === name : name.test(b.textContent)));
  if (!found) throw new Error(`no button ${String(name)}`);
  found.click();
});
const said = (what: string): (string | undefined)[] => log.filter(([kind]) => kind === what).map(([, detail]) => detail);
const rest = (ms: number): Promise<void> => act(() => new Promise<void>((done) => setTimeout(done, ms)));
const hand = (): number[] => [...host.querySelectorAll('[data-tile]')].map((el) => Number(el.getAttribute('data-tile')));

beforeEach(() => {
  log = [];
  problems = [];
  localStorage.clear();
  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => void problems.push(args));
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  expect(problems).toEqual([]);
});

/** Ends 5 and 2; the hand fits left, both, and nowhere. */
const twoEnds = (): DominoState => ({
  ...begin(), line: [{ id: idOf(5, 5), l: 5, r: 5 }, { id: idOf(5, 2), l: 5, r: 2 }], start: 0, turn: 0,
  hands: [[idOf(5, 0), idOf(3, 2), idOf(6, 6)], [1, 2, 3]], last: { seat: 1, end: 'R' },
});

describe('choosing a tile', () => {
  it('proposes a tile that fits one end, and lets it be put back', () => {
    show(twoEnds());
    expect(q(`[data-tile="${idOf(5, 0)}"]`).dataset.fits).toBe('L');
    tap(idOf(5, 0));
    expect(said('propose')).toEqual([`${idOf(5, 0)}L`]);
    expect(q('[data-ghost]').dataset.id).toBe(String(idOf(5, 0)));
    tap(idOf(5, 0));
    expect(said('cancel')).toHaveLength(1);
    expect(has('[data-ghost]')).toBe(false);
  });
  it('asks which end only when the ends differ', () => {
    const s = { ...twoEnds(), hands: [[1, idOf(5, 2)], [2]] as [number[], number[]], line: [{ id: idOf(5, 5), l: 5, r: 5 }, { id: idOf(5, 4), l: 5, r: 4 }, { id: idOf(4, 2), l: 4, r: 2 }] };
    show(s);
    tap(idOf(5, 2));
    expect(said('propose')).toEqual([]);
    expect(q(`[data-tile="${idOf(5, 2)}"]`).getAttribute('aria-pressed')).toBe('true');
    expect(q('[data-end="L"]').getAttribute('aria-label')).toBe('Left end, 5, your tile fits here');
    press('Right end · 2');
    expect(said('propose')).toEqual([`${idOf(5, 2)}R`]);
    // the marker at the other end moves it over
    act(() => q('[data-end="L"]').click());
    expect(said('propose')).toEqual([`${idOf(5, 2)}R`, `${idOf(5, 2)}L`]);
  });
  it('never asks when both ends show the same number', () => {
    show({ ...twoEnds(), line: [{ id: idOf(5, 5), l: 5, r: 5 }], hands: [[idOf(5, 0)], [2]] });
    tap(idOf(5, 0));
    expect(said('propose')).toEqual([`${idOf(5, 0)}R`]);
  });
  it('leaves a tile that does not fit to the shell, which says why', () => {
    show(twoEnds());
    tap(idOf(6, 6));
    expect(said('propose')).toEqual([`${idOf(6, 6)}R`]);
    expect(has('[data-ghost]')).toBe(false);
    act(() => q('[data-end="R"]').click());
    expect(said('why')).toEqual(['Pick a tile first.']);
  });
  it('reads a whole turn aloud without the chain', () => {
    show(twoEnds());
    expect(q(`[data-tile="${idOf(5, 0)}"]`).getAttribute('aria-label')).toBe('Five-blank, fits the left end');
    expect(q(`[data-tile="${idOf(6, 6)}"]`).getAttribute('aria-label')).toBe("Double six, doesn't fit");
    expect(q('[role="img"]').getAttribute('aria-label')).toBe('Line of 2 tiles. Left end five, right end two. From the left: double five, five-two.');
    expect(q('[data-opponent] .sr-only').textContent).toBe('Robin has 3 tiles. 14 in the boneyard.');
  });
  it('raises nothing while it is not my go', () => {
    show(twoEnds(), 0, { interactive: false });
    expect(has('[data-fits]')).toBe(false);
    expect(has('[data-draw]')).toBe(false);
  });
});

describe('drawing', () => {
  const before = (): DominoState => play(begin(), upTo(13)); // seat 1 draws next
  it('offers Draw when nothing fits', () => {
    show(before(), 1);
    expect(q('[data-draw]').textContent).toMatch(/^Draw until one fits\d+ left to draw · Can't be taken back$/);
    act(() => q('[data-draw]').click());
    expect(said('propose')).toEqual(['d!']);
  });
  it('turns my tiles up one by one, reads them out once and focuses the one that fits', async () => {
    const s = before();
    const { state, events } = game.apply(s, { t: 'draw' }, 1);
    const tiles = (events[0] as Extract<DominoEvent, { t: 'draw' }>).secret!.tiles;
    show(s, 1, { interactive: false, playing: events });
    expect(hand().length).toBeGreaterThan(s.hands[1].length);
    expect(hand().length).toBeLessThan(s.hands[1].length + tiles.length);
    await rest(1000);
    expect(said('played')).toHaveLength(1);
    expect(hand()).toHaveLength(s.hands[1].length + tiles.length);
    show(state, 1);
    expect(said('say')).toHaveLength(1);
    expect(said('say')[0]).toMatch(/^You drew .+ fits\.$/);
    expect(document.activeElement?.getAttribute('data-tile')).toBe(String(tiles.at(-1)));
    await rest(700);
    expect(hand()).toEqual(state.hands[1]);
  });
  it('shows the other phone how many, and no face anywhere', async () => {
    const s = before();
    const { events } = game.apply(s, { t: 'draw' }, 1);
    const open = events.map(({ secret, ...e }: DominoEvent & { secret?: { tiles: number[] } }) => (void secret, e) as DominoEvent);
    show(s, 0, { interactive: false, playing: open });
    await rest(1000);
    const count = (events[0] as Extract<DominoEvent, { t: 'draw' }>).count;
    expect(q('[data-drew]').textContent).toBe(`drew ${count}`);
    expect(q('[data-opponent]').dataset.count).toBe(String(s.hands[1].length + count));
    expect([...q('[data-opponent]').querySelectorAll('[data-left],[data-tile],circle[r="8.5"]')]).toEqual([]);
  });
  it('shows everything at once with animations off', async () => {
    const s = before();
    const { events } = game.apply(s, { t: 'draw' }, 1);
    show(s, 1, { interactive: false, playing: events, comfort: { ...DEFAULT_COMFORT, speed: 'off' } });
    await rest(10);
    expect(said('played')).toHaveLength(1);
  });
});

describe('the round card', () => {
  const between = (): DominoState => play(begin('otter', TO50), V1);
  it('lets the winner deal and the other one wait', () => {
    show(between());
    expect(q('[data-testid="round-card"]').textContent).toContain('20 − 8 = 12 to Sam');
    expect(document.activeElement?.textContent).toBe('Deal round 2');
    press('Deal round 2');
    expect(said('propose')).toEqual(['n!']);
    show(between(), 1);
    expect(q('[data-testid="round-card"]').textContent).toContain('Sam deals next.');
  });
  it('stays until I have read it, even when the next round is under way, and keeps the finished line', () => {
    show(between(), 1);
    const next = play(between(), '0n');
    const led = game.apply(next, game.legalMoves(next, 0)[0]!, 0).state;
    show(led, 1);
    expect(has('[data-testid="round-card"]')).toBe(true);
    expect(q('[data-chain]').dataset.chain).toBe('22');
    press('On to round 2');
    expect(has('[data-testid="round-card"]')).toBe(false);
    expect(q('[data-chain]').dataset.chain).toBe('1');
    expect(hand()).toHaveLength(7);
  });
  it('plays nothing under the card, and does not keep the shell waiting', async () => {
    show(between(), 1);
    const next = play(between(), '0n');
    const { events } = game.apply(next, game.legalMoves(next, 0)[0]!, 0);
    show(next, 1, { interactive: false, playing: events });
    await rest(20);
    expect(said('played')).toHaveLength(1);
    expect(q('[data-chain]').dataset.chain).toBe('22');
  });
  it('is not shown to somebody who opens a match later', () => {
    show(play(between(), '0n'), 1);
    expect(has('[data-testid="round-card"]')).toBe(false);
  });
  it('gives way to the shell when the match is over, and turns both hands up', () => {
    show(play(begin('otter', { ...CLASSIC, target: 1 }), V1), 1);
    expect(has('[data-testid="round-card"]')).toBe(false);
    expect(q('[data-opponent]').querySelectorAll('circle[r="8.5"]').length).toBeGreaterThan(0);
  });
  it('lists the rounds', () => {
    show(begin(), 1);
    press('Round 1');
    expect(document.body.textContent).toContain('No rounds finished yet.');
    show(play(between(), '0n'), 0);
    expect(document.querySelector('[data-rounds]')?.textContent).toMatch(/Round 1: Sam.*Jammed.*Left: Sam 8, Robin 20.*Drew: Sam 5, Robin 7.*12 points/);
  });
});

describe('odd moments', () => {
  it('draws backs when it was given a hidden hand of my own', () => {
    show({ ...begin(), turn: 0, hands: [[HIDDEN, HIDDEN], [HIDDEN]] }, 0, { interactive: false });
    expect(hand()).toEqual([]);
  });
  it('fits twenty tiles and thirteen in the rack', () => {
    show(crowded());
    expect(hand()).toHaveLength(13);
    expect(Number(q('[data-unit]').dataset.unit)).toBeGreaterThanOrEqual(12);
    expect(host.querySelectorAll('[data-line]')).toHaveLength(20);
    expect(host.querySelectorAll('[data-end]')).toHaveLength(2);
    expect(has('[data-napper]')).toBe(true);
  });
  it('remembers how I like my tiles', () => {
    show(twoEnds());
    press(/^Your tiles/);
    expect(localStorage.getItem('table-dominoes.sort')).toBe('fits');
  });
});

describe('words and wiring', () => {
  it('has six headlines a case, each filled in completely', () => {
    for (const [which, list] of Object.entries(HEADLINES)) {
      expect(new Set(list).size).toBe(6);
      for (let i = 0; i < 6; i++) expect(headline(which as keyof typeof HEADLINES, i, { W: 'Sam', tile: '6-2', n: 'six', pts: 41 })).not.toMatch(/[{}]/);
    }
    const r = { w: 0 as Seat, how: 'out' as const, pts: 8, pips: [0, 8] as [number, number], dbl: true, drew: [0, 0] as [number, number], left: [[], [1]] as [number[], number[]] };
    for (let i = 1; i <= 6; i++) expect(headlineFor(r, i, ['The Tide', 'Sam'], null)).not.toMatch(/on the \.|[{}]|double \./);
    expect(headlineFor(r, 0, ['Sam', 'Robin'], idOf(3, 3))).toBe('Sam finishes with a flourish: double three.');
    expect(CARD.sum({ big: 20, small: 8, pts: 12, total: false, out: false }, 'The Tide')).toBe('20 − 8 = 12 to the Tide');
  });
  it('keeps the rules pages short', () => {
    expect(PAGES).toHaveLength(5);
    for (const page of PAGES) {
      expect(page.title.length).toBeLessThanOrEqual(32);
      expect(page.body.length).toBeLessThanOrEqual(320);
    }
  });
  it('coaches: doubles, then heavy tiles, then variety', () => {
    const s = twoEnds();
    const at = (...ids: number[]): string | null => coach({ ...s, hands: [ids, [1]] }, 0);
    expect(at(idOf(2, 2), idOf(5, 4))).toMatch(/^Doubles/);
    expect(at(idOf(5, 0), idOf(6, 6))).toMatch(/^Heavy/);
    expect(at(idOf(5, 0), idOf(3, 1))).toMatch(/^Try to keep/);
    expect(at(idOf(3, 1))).toBeNull();
    expect(coach(s, 1)).toBeNull();
  });
  it('offers the four ways to play', () => {
    expect(presets.map((x) => [x.id, x.kind, x.rules.target, x.rules.variant])).toEqual([['classic', 'classic', 100, 'draw'], ['quick', 'quick', 50, 'draw'], ['single', 'quick', 1, 'draw'], ['block', 'twist', 50, 'block']]);
    expect(Object.fromEntries(ruleSpecs.map((r) => [r.key, r.default]))).toEqual(CLASSIC);
    expect(def.game.viewFor).toBeDefined();
  });
});
