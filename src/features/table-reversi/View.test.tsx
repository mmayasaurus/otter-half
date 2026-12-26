// @vitest-environment happy-dom
// The board as the shell drives it, against the real board kit: what is on it, what is said, and when a move is done.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_COMFORT, type Seat, type TableSession } from '@/kits/table-core-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { PAGES } from './content';
import { demoOf } from './Demo';
import { game, type RvEvent, type RvMove, type RvState } from './rules';
import { View } from './View';

type Props = ViewProps<RvState, RvMove, RvEvent>;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// the simulated browser rejects a cancelled animation where nobody can catch it; without this, motion animates by itself
Reflect.deleteProperty(Element.prototype, 'animate');
vi.setConfig({ testTimeout: 60_000 }); // quick alone, slow while the shared machine is busy

let root: Root;
let host: HTMLElement;
let problems: unknown[][];
const NAMES: [string, string] = ['Sam', 'Robin'];
const start = game.setup({}, { seed: 'x', n: 0 }, { firstSeat: 0 });
const at = (name: string): number => (8 - Number(name[1])) * 8 + 'abcdefgh'.indexOf(name[0]!);

/** The position after a line, and what its last move did. */
function after(line: string, first: Seat = 0): { before: RvState; state: RvState; events: RvEvent[] } {
  let state = game.setup({}, { seed: 'x', n: 0 }, { firstSeat: first });
  let before = state;
  let events: RvEvent[] = [];
  for (const cell of line.match(/[a-h]\d/g)!.map(at)) {
    before = state;
    ({ state, events } = game.apply(state, { cell }, state.turn));
  }
  return { before, state, events };
}

function show(view: RvState, me: Seat = 0, over: Partial<Props> & { mode?: string; tide?: boolean } = {}): void {
  const { mode = 'partner', tide, ...props } = over;
  const interactive = props.interactive ?? (view.turn === me && !view.over);
  const seat = (n: Seat) => ({ seat: n, who: tide && n !== me ? 'tide' : `m${n}`, name: NAMES[n], color: 'x', otter: null, isMe: n === me });
  const session = { mode, seats: [seat(0), seat(1)], me, view } as unknown as TableSession<RvState, RvMove, RvEvent>;
  act(() => root.render(
    <View
      session={session} view={view} me={me} legal={interactive ? game.legalMoves(view, me) : []} interactive={interactive} playing={null} onPlayed={() => undefined}
      propose={() => undefined} proposed={null} cancel={() => undefined} ghost={null} hint={null} comfort={DEFAULT_COMFORT} hints
      why={() => undefined} say={() => undefined} phase={view.over ? 'over' : interactive ? 'play' : 'waiting'} names={NAMES} lastEvents={null}
      policyFor={() => 'preview'} {...props}
    />,
  ));
}
const strip = (): string => host.querySelector('[data-strip] p')!.textContent;
const balance = (): string => host.querySelector('[data-balance]')!.getAttribute('data-balance')!;
const label = (cell: string): string => host.querySelector(`button[data-tb-cell="${at(cell)}"]`)!.getAttribute('aria-label')!;
const note = (): string | undefined => host.querySelector('[data-pass-note]')?.textContent;
const wait = (ms: number): Promise<void> => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.useFakeTimers();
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
  vi.useRealTimers();
  expect(problems).toEqual([]);
});

describe('the strip', () => {
  it('says who I am, whichever seat is dark', () => {
    show(start, 0);
    expect(strip()).toBe("You're dark");
    show(start, 1);
    expect(strip()).toBe("You're light");
    show(game.setup({}, { seed: 'x', n: 0 }, { firstSeat: 1 }), 1);
    expect(strip()).toBe("You're dark");
    show(start, 0, { mode: 'team' });
    expect(strip()).toBe('You two are dark');
    show(start, 0, { mode: 'tabletop' });
    expect(strip()).toBe('Sam is dark');
  });
  it('counts a preview, tells of a skipped turn, and ends with the counts', () => {
    show(start, 0, { proposed: { cell: at('d3') } });
    expect(strip()).toBe('Turns 1 pebble');
    expect(host.querySelector('[data-turn-rings="1"]')).not.toBeNull();
    expect(label('d4')).toBe("d4: Robin's light pebble, would turn");
    const passed = after('d3c3e6d2d1e1b2c1');
    show(passed.state, 0);
    expect(strip()).toBe('Sam had no move. Robin again.');
    const wiped = after('e6f4e3f6g5d6e7f5c5');
    show(wiped.state, 1);
    expect(strip()).toBe('Dark 13, light 0');
    expect(balance()).toBe('13-0');
    expect(host.querySelector('[data-turn-rings]')).toBeNull();
  });
  it('names dark first in the board’s label, also when dark sits second', () => {
    const { state } = after('d3', 1);
    show(state, 0);
    expect(host.querySelector('[aria-label="Reversi board, dark 4, light 1"]')).not.toBeNull();
    expect(label('d3')).toMatch(/^d3: Robin's dark pebble, last move$/);
    expect(label('d4')).toBe("d4: Robin's dark pebble, turned last move");
  });
});

describe('playing a commit', () => {
  it('lands the pebble, shows the skipped turn, then hands over; the note outlives the move', async () => {
    const { before, state, events } = after('d3c3e6d2d1e1b2c1');
    expect(events.map((e) => e.t)).toEqual(['place', 'pass']);
    const onPlayed = vi.fn();
    show(before, 0, { playing: events, onPlayed, interactive: false });
    expect(balance()).toBe(`${state.cells.filter((c) => c === 1).length}-${state.cells.filter((c) => c === 2).length}`);
    expect(note()).toBeUndefined();
    await wait(600);
    expect(note()).toBe('Sam has nowhere to play. Robin again.');
    expect(onPlayed).not.toHaveBeenCalled();
    await wait(700);
    expect(onPlayed).toHaveBeenCalledTimes(1);
    show(state, 0);
    expect(note()).toBeDefined();
    await wait(700); // 1600 ms after it came
    await wait(400); // and faded
    expect(note()).toBeUndefined();
  });
  it('is done within the shell’s limit at every speed, and at once when animation is off', async () => {
    const { before, events } = after('d3c3e6d2d1e1b2c1');
    for (const [speed, limit] of [[0.5, 4400], [1, 2200], [2, 1100], ['off', 60]] as const) {
      const onPlayed = vi.fn();
      show(before, 0, { playing: [...events], onPlayed, interactive: false, tide: true, comfort: { ...DEFAULT_COMFORT, speed } });
      await wait(limit);
      expect(onPlayed, String(speed)).toHaveBeenCalledTimes(1);
      show(before, 0);
    }
  });
  it('makes the bar swell once for a wave, without starting the bar over', async () => {
    // a1 closes a full column, row and diagonal
    const cells = start.cells.map((_, i) => (i === 56 ? 0 : i === 0 || i === 7 || i === 63 ? 1 : 2) as 0 | 1 | 2);
    const before: RvState = { ...start, cells };
    const { events } = game.apply(before, { cell: 56 }, 0);
    const bar = (): HTMLElement => host.querySelector('[data-balance] > div')!;
    show(before, 0);
    const same = bar();
    show(before, 0, { playing: events, interactive: false });
    let tallest = 1;
    for (let t = 0; t < 30; t += 1) {
      await wait(50);
      tallest = Math.max(tallest, Number(/scaleY\(([\d.]+)\)/.exec(bar().style.transform)?.[1] ?? 1));
    }
    expect(tallest).toBeGreaterThan(1.8);
    expect(bar()).toBe(same);
    expect(bar().style.transform).toMatch(/^(none)?$/);
  });
  it('leaves no timer behind when the screen closes mid-move', async () => {
    const { before, events } = after('d3c3e6d2d1e1b2c1');
    show(before, 0, { playing: events, interactive: false });
    await wait(600);
    expect(note()).toBeDefined();
    act(() => root.render(null));
    await wait(5000);
    expect(host.innerHTML).toBe('');
  });
});

it('every rules page draws its picture, and page 2 plays its move once', async () => {
  for (const [i, { picture }] of PAGES.entries()) {
    const Demo = demoOf(picture);
    act(() => root.render(<Demo key={i} />));
    const count = (side: number): number => host.querySelectorAll(`[data-tb-token][data-tb-side="${side}"]`).length;
    const all = picture.rows.join('');
    expect(host.querySelectorAll('button')).toHaveLength(0);
    expect([count(0), count(1)], `page ${i + 1}`).toEqual([all.replace(/[^D]/g, '').length, all.replace(/[^L]/g, '').length]);
    if (!picture.plays) continue;
    await wait(3000);
    expect([count(0), count(1)]).toEqual([10, 0]);
  }
});
