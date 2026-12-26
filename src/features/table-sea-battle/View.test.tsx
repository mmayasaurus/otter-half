// @vitest-environment happy-dom
// What taps do on the charts, against the real board kit. The shell around them is played by a few lines of state.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_COMFORT, type Seat } from '@/kits/table-core-kit';
import { Bench, match, throwAt, unplaced, type Props } from './dev/Bench';
import { BOAT_NAMES } from './content';
import { coach, def, scoreLines } from './def';
import { fleetCode, fleetProblem } from './fleet';
import type { Fleet } from './fleet';
import { decode, game } from './rules';
import type { SeaEvent, SeaState } from './rules';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// the test page only pretends to animate; without that, everything shows its end at once, as on an old phone
Reflect.deleteProperty(Element.prototype, 'animate');

let root: Root;
let host: HTMLElement;
/** A match of its own for every test: an unfinished fleet is remembered per match. */
let id = '';
let count = 0;
let log: [string, string | undefined][];
let problems: unknown[][];

const show = (state: SeaState, me: Seat = 0, over: Partial<Props> = {}): void => act(() => root.render(<Bench id={id} state={state} me={me} over={over} log={(what, detail) => log.push([what, detail])} />));
const tap = (cell: number): void => act(() => host.querySelector<HTMLElement>(`button[data-tb-cell="${cell}"]`)!.click());
const press = (name: string): void => act(() => [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === name)!.click());
const marks = (kind: string): number[] => [...host.querySelectorAll(`[data-tb-mark="${kind}"]`)].map((el) => Number(el.getAttribute('data-tb-mark-cell'))).sort((x, y) => x - y);
const said = (what: string): (string | undefined)[] => log.filter(([kind]) => kind === what).map(([, detail]) => detail);
const label = (cell: number): string => host.querySelector(`button[data-tb-cell="${cell}"]`)!.getAttribute('aria-label')!;
const boats = (): Fleet => [...host.querySelectorAll('[data-boat]')].map((el) => {
  const [, at, dir] = el.getAttribute('data-boat')!.split(',').map(Number);
  return { at: at!, dir: dir === 1 ? 1 : 0 };
});
const rest = (ms: number): Promise<void> => act(() => new Promise<void>((done) => setTimeout(done, ms)));

beforeEach(() => {
  id = `bench-${count++}`;
  log = [];
  problems = [];
  // nobody is signed in here, so the comfort settings cannot be loaded and the defaults are used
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

describe('anchoring', () => {
  it('offers a ready fleet exactly once, and again only when it changed', () => {
    show(unplaced());
    expect(fleetProblem(boats())).toBeNull();
    expect(said('propose')).toEqual([fleetCode(boats())]);
    show(unplaced(), 0, { hints: false }); // any other render
    expect(said('propose')).toHaveLength(1);
    press('Shuffle');
    expect(said('propose')).toEqual([expect.any(String), fleetCode(boats())]);
  });

  it('moves a boat with two taps and turns it with a third', () => {
    show(unplaced(), 0, { hint: decode('p000g0w1c1s'), interactive: true });
    expect(fleetCode(boats())).toBe('000g0w1c1s');
    tap(63);
    expect(said('say')).toEqual(['Tap a boat first, then the water.']);
    tap(32);
    expect(host.querySelectorAll('[data-selected-boat]')).toHaveLength(1);
    expect(label(32)).toMatch(/^a4, your skiff .+, selected$/);
    tap(63);
    expect(boats()[4]).toEqual({ at: 62, dir: 0 });
    tap(62);
    expect(boats()[4]).toEqual({ at: 54, dir: 1 }); // turned around its bow, and slid back up
    tap(7);
    expect(boats()[4]).toEqual({ at: 7, dir: 1 });
    expect(said('propose').at(-1)).toBe(fleetCode(boats()));
  });

  it('says what is in the way', () => {
    show(unplaced(), 0, { hint: decode('p000g0w1c1s') });
    tap(32); // the skiff lies along the row: with its bow on e8 it would need f8 too, but d8 belongs to the ketch
    tap(4);
    expect(boats()[4]).toEqual({ at: 4, dir: 0 });
    tap(0);
    tap(12); // four spaces from e7 to h7 are free
    expect(boats()[0]).toEqual({ at: 12, dir: 0 });
    tap(16);
    tap(11); // the sloop would cover d7 to f7
    expect(said('why')).toEqual(['The ketch is moored there already.']);
    expect(fleetProblem(boats())).toBeNull();
  });

  it('turns with the keyboard', () => {
    show(unplaced(), 0, { hint: decode('p000g0w1c1s') });
    tap(32);
    act(() => void host.querySelector('[data-tb-cell="32"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', bubbles: true })));
    expect(boats()[4]).toEqual({ at: 32, dir: 1 });
  });

  it('Undo brings back the fleet the chart opened with, and offers it', () => {
    show(unplaced());
    const opening = fleetCode(boats());
    press('Shuffle');
    press('Shuffle');
    expect(fleetCode(boats())).not.toBe(opening);
    show(unplaced(), 0, { proposed: null });
    expect(fleetCode(boats())).toBe(opening);
    expect(said('propose').at(-1)).toBe(opening);
  });

  it('keeps the draft when the shell drops the proposal by itself', () => {
    show(unplaced());
    press('Shuffle');
    const mine = fleetCode(boats());
    show(unplaced(), 0, { proposed: null, interactive: false }); // a commit started
    expect(fleetCode(boats())).toBe(mine);
    show(unplaced(), 0, { proposed: null }); // and was refused
    expect(fleetCode(boats())).toBe(mine);
    expect(said('propose').at(-1)).toBe(mine);
  });

  it('does nothing when it is not interactive', () => {
    show(unplaced(), 0, { interactive: false });
    expect(log).toEqual([]);
    expect([...host.querySelectorAll('button')].filter((b) => !b.dataset.tbCell).every((b) => b.disabled)).toBe(true);
  });
});

describe('aiming', () => {
  it('proposes with the last pebble, and picking one up keeps the others', () => {
    show(match());
    tap(10);
    tap(3);
    expect(said('propose')).toEqual([]);
    expect(label(10)).toBe('c7, pebble ready, lined up');
    tap(40);
    expect(said('propose')).toEqual([throwAt(3, 10, 40)]);
    tap(41);
    expect(said('say')).toEqual(['Your pebbles are all out. Tap one to pick it back up.']);
    tap(3);
    expect(said('cancel')).toHaveLength(1);
    expect(marks('ghost')).toEqual([10, 40]);
    tap(4);
    expect(said('propose').at(-1)).toBe(throwAt(4, 10, 40));
    show(match(), 0, { proposed: null }); // Undo in the turn bar
    expect(marks('ghost')).toEqual([]);
  });

  it('keeps the pebbles while the volley is on its way, and drops them when it has landed', () => {
    const before = match();
    show(before);
    [3, 10, 40].forEach(tap);
    show(before, 0, { interactive: false, proposed: null });
    expect(marks('ghost')).toEqual([3, 10, 40]);
    show(match([throwAt(3, 10, 40)]), 0, { proposed: null });
    expect(marks('ghost')).toEqual([]);
    expect([...marks('hit'), ...marks('miss')].sort((x, y) => x - y)).toEqual([3, 10, 40]);
  });

  it('takes the volley back in hand after an offline hold', () => {
    show(match(), 0, { proposed: decode(throwAt(1, 2, 3)) });
    expect(marks('ghost')).toEqual([1, 2, 3]);
  });

  it('knows what has been looked at, and shows the hint without touching the pebbles', () => {
    show(match([throwAt(5, 12, 13), throwAt(18, 27, 44)]), 0, { hint: decode(throwAt(20, 21, 22)) });
    const [miss] = marks('miss');
    tap(miss!);
    expect(said('why')).toEqual(['Already looked there.']);
    expect(marks('hint')).toEqual([20, 21, 22]);
    expect(marks('ghost')).toEqual([]);
    expect(label(miss!)).toMatch(/splash, miss$/);
  });

  it('has two pebbles with a Head Start, and says for how long', () => {
    const state = match([], { light: true });
    show(state);
    expect(host.querySelector('[data-pebbles]')!.getAttribute('data-pebbles')).toBe('2/2');
    expect(host.textContent).toContain('Head Start: 4 to go');
    expect(coach(game.viewFor!(state, 0), 0)).toBe('Head Start: two pebbles a go, for four more volleys.');
    tap(1);
    tap(2);
    expect(said('propose')).toEqual([throwAt(1, 2)]);
  });

  it('says that this is the last reply for as long as it lasts', () => {
    const fleet = 'p000g0w1c1s';
    const codes = ['f000102', 'f030809', 'f0a0g0h', 'f0i0o0p', 'f0w0x1r'];
    show(match(codes.flatMap((c, i) => (i < 4 ? [c, c] : [c])), { fleets: [fleet, fleet] }), 1);
    expect(host.querySelector('[data-pebbles]')!.textContent).toContain('One last reply');
  });

  it('only asks whose go it is when it is not mine', () => {
    show(match([throwAt(5, 12, 13)]));
    tap(20);
    expect(said('propose')).toEqual([throwAt(20)]);
    expect(marks('ghost')).toEqual([]);
  });
});

describe('what the screen gives away', () => {
  it('has no element, label or name for a boat that is still afloat', () => {
    // Robin's fleet: hit twice, nothing found
    const state = match([throwAt(5, 12, 13), throwAt(0, 1, 2), throwAt(20, 21, 22)]);
    const hidden = state.sides[1].boats.filter((b) => !b.sunk);
    show(state);
    expect(host.querySelector('[data-waters="theirs"]')).not.toBeNull();
    expect(host.querySelectorAll('[data-boat]')).toHaveLength(state.sides[1].boats.length - hidden.length);
    for (const b of hidden) expect(host.innerHTML).not.toContain(BOAT_NAMES[b.name]!.replace("'", '&#x27;'));
    for (const cell of marks('hit')) expect(label(cell)).toMatch(/^[a-h][1-8], hit$/);
    for (const b of host.querySelectorAll('[data-strip] button')) expect(b.getAttribute('aria-label')).toMatch(/Still out there\.$|Found\.$/);
  });

  it('lets the other phone see only its own fleet', () => {
    const state = match();
    show(state, 1);
    act(() => [...host.querySelectorAll<HTMLElement>('[role="radio"]')].find((r) => r.textContent === 'My waters')!.click());
    expect(boats()).toEqual(state.sides[1].boats.map(({ at, dir }) => ({ at, dir })));
    for (const b of state.sides[0].boats) expect(host.innerHTML).not.toContain(BOAT_NAMES[b.name]!.replace("'", '&#x27;'));
  });

  it('refuses to draw a broken view', () => {
    expect(() => show(match(), 0, { view: { ...match(), size: 9 } })).toThrow('soaked');
  });
});

const listening = { addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => true, onchange: null };

describe('watching', () => {
  const before = match([throwAt(5, 12, 13)]);
  const applied = game.apply(before, decode(throwAt(18, 27, 44)), 1);

  it.each([false, true])('shows the partner\'s volley on my waters, one pebble at a time, then theirs again (reduced motion: %s)', async (still) => {
    const real = window.matchMedia.bind(window);
    vi.spyOn(window, 'matchMedia').mockImplementation((q) => (q.includes('prefers-reduced-motion') ? { ...listening, media: q, matches: still } : real(q)));
    let flights = 0;
    let done = 0;
    const events = applied.events as SeaEvent[];
    show(before, 0, { playing: events, onPlayed: () => (done += 1), interactive: false, comfort: { ...DEFAULT_COMFORT, speed: 2 } });
    expect(host.querySelector('[data-waters]')!.getAttribute('data-waters')).toBe('mine');
    const seen = new Set<number>();
    for (let i = 0; i < 200 && !done; i++) {
      seen.add(marks('hit').length + marks('miss').length);
      flights += host.querySelectorAll('[data-fx="flight"]').length;
      await rest(15);
    }
    expect(done).toBe(1);
    expect([...seen]).toEqual([0, 1, 2, 3]);
    expect(flights > 0).toBe(!still);
    show(applied.state, 0);
    await rest(650);
    expect(host.querySelector('[data-waters]')!.getAttribute('data-waters')).toBe('theirs');
  });

  it.each([1, 'off'] as const)('never loses sight of my own fleet while it drops anchor (speed %s)', async (speed) => {
    const start = unplaced();
    const mine = decode('p000g0w1c1s');
    show(start, 0, { hint: mine });
    const fleet = boats();
    const { state, events } = game.apply(start, mine, 0);
    let done = 0;
    const seen = new Set<string>();
    const look = (): void => void seen.add(JSON.stringify(boats()));
    show(start, 0, { hint: mine, playing: events as SeaEvent[], onPlayed: () => (done += 1), interactive: false, comfort: { ...DEFAULT_COMFORT, speed } });
    for (let i = 0; i < 100 && !done; i++) {
      look();
      await rest(15);
    }
    look();
    show(state, 0);
    look();
    expect(done).toBe(1);
    expect([...seen]).toEqual([JSON.stringify(fleet)]);
    expect(host.querySelector('[data-face]')!.getAttribute('data-face')).toBe('waiting');
  });

  it('shows everything at once at speed off', async () => {
    let done = 0;
    show(before, 0, { playing: applied.events as SeaEvent[], onPlayed: () => (done += 1), interactive: false, comfort: { ...DEFAULT_COMFORT, speed: 'off' } });
    await rest(10);
    expect([done, marks('hit').length + marks('miss').length]).toEqual([1, 3]);
  });

  it('says the same line after my volley and after a reload', () => {
    const mine = game.apply(match(), decode(throwAt(5, 12, 13)), 0);
    show(mine.state, 0, { lastEvents: mine.events as SeaEvent[] });
    const [line] = said('say');
    expect(line).toBeTruthy();
    act(() => root.unmount());
    root = createRoot(host);
    show(mine.state, 0, { lastEvents: mine.events as SeaEvent[] });
    expect(said('say')).toEqual([line, line]);
  });
});

describe('the end', () => {
  const P = ['f000102', 'f030809', 'f0a0g0h', 'f0i0o0p', 'f0w0x1r'];
  const end = match(P.flatMap((c) => [c, c]), { fleets: ['p000g0w1c1s', 'p000g0w1c1s'] });

  it('opens both charts, names and all', () => {
    show(end, 0);
    expect(boats()).toHaveLength(5);
    expect(host.querySelectorAll('[data-names] span')).toHaveLength(5);
    act(() => host.querySelector<HTMLElement>('[role="radio"]:not([aria-checked="true"])')!.click());
    expect(boats()).toHaveLength(5);
  });

  it('scores it', () => {
    expect(scoreLines(end)).toEqual([
      { label: 'Boats found', values: [5, 5] }, { label: 'Volleys', values: [5, 5] },
      { label: 'Pebbles on target', values: ['14 of 15', '14 of 15'] }, { label: 'Best volley', values: [3, 3] },
    ]);
    expect(def.feats!(end, [])).toHaveLength(2);
  });

  it('coaches only where it helps', () => {
    const fleets: [string, string] = ['p000g0w1c1s', 'p000g0w1c1s'];
    const see = (volleys: string[], me: Seat): string | null => coach(game.viewFor!(match(volleys, { fleets }), me), me);
    expect(coach(unplaced(), 0)).toBeNull();
    expect(see([], 0)).toBe('Pick three patches of fog, then Fire.');
    expect(see([P[0]!, 'f1p1q1r'], 0)).toBe("Something's there. Try the water next to it.");
    expect(see(['f1p1q1r', 'f1p1q1r'], 0)).toBeNull();
    expect(see(P.flatMap((c, i) => (i < 4 ? [c, c] : [c])), 1)).toBe("One last volley. Find what's left and it's a draw.");
    expect(coach(end, 0)).toBeNull();
  });
});
