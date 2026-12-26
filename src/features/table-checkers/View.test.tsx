// @vitest-environment happy-dom
// What a tap does on the board, against the real board kit. The shell around it is played by a few lines of state.
import { act, useState, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TableSession, TurnRecord } from '@/kits/table-core-kit';
import { DEFAULT_COMFORT, type Seat } from '@/kits/table-core-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { CLASSIC, LINES, cellOf, decode, encode, game, legalMoves, nameOf, newState, position, type CkEvent, type CkMove, type CkState, type Sq } from './rules';
import { View } from './View';

type Props = ViewProps<CkState, CkMove, CkEvent>;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLElement;
let said: string[];
let played: string[];
let problems: unknown[][];
let history: TurnRecord<CkMove, CkEvent>[] = [];
let update: (p: Partial<Props>) => void;

const seat = (n: Seat, me: Seat) => ({ seat: n, who: `m${n}`, name: n === 0 ? 'Sam' : 'Robin', color: '#333333', otter: null, isMe: n === me });

function Table({ view, me, over }: { view: CkState; me: Seat; over: Partial<Props> }): ReactElement {
  const [proposed, setProposed] = useState<CkMove | null>(null);
  const [extra, setExtra] = useState<Partial<Props>>(over);
  update = (p) => setExtra((e) => ({ ...e, ...p }));
  const now = extra.view ?? view;
  const interactive = extra.interactive ?? now.turn === me;
  const session = { mode: 'partner', seats: [seat(0, me), seat(1, me)], outcome: game.outcome(now), me, view: now, history: () => Promise.resolve(history) } as unknown as TableSession<CkState, CkMove, CkEvent>;
  return (
    <View
      session={session} view={now} me={me} legal={interactive ? legalMoves(now, me) : []} interactive={interactive} playing={null} onPlayed={() => undefined}
      propose={(m) => {
        if (proposed && encode(proposed) === encode(m)) played.push(encode(m));
        setProposed(m);
      }}
      proposed={proposed} cancel={() => setProposed(null)} ghost={null} hint={null} comfort={{ ...DEFAULT_COMFORT, speed: 'off' }} hints
      why={(line) => void said.push(line)} say={() => undefined} phase={now.over ? 'over' : interactive ? 'play' : 'waiting'} names={['Sam', 'Robin']} lastEvents={null}
      policyFor={() => 'preview'} {...extra}
    />
  );
}

function show(view: CkState, me: Seat = 0, over: Partial<Props> = {}): void {
  act(() => root.render(<Table view={view} me={me} over={over} />));
}
const tap = (s: Sq): void => act(() => host.querySelector<HTMLElement>(`button[data-tb-cell="${cellOf(s)}"]`)!.click());
const marks = (kind: string): number[] => [...host.querySelectorAll(`[data-tb-mark="${kind}"]`)].map((el) => Number(el.getAttribute('data-tb-mark-cell'))).sort((x, y) => x - y);
const cells = (...squares: Sq[]): number[] => squares.map(cellOf).sort((x, y) => x - y);
const note = (): string => host.querySelector('[data-ck-note]')!.textContent;
const label = (s: Sq): string => host.querySelector(`button[data-tb-cell="${cellOf(s)}"]`)!.getAttribute('aria-label')!;
const rowOfMine = (whose: 'me' | 'other'): Element => host.querySelector(`[data-ck-taken="${whose}"] [data-ck-row]`)!;

beforeEach(() => {
  said = [];
  played = [];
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

const FORK = position({ a: [1, 9], b: [14, 22, 23, 32] }, 0);

describe('choosing a move', () => {
  it('a step: two taps, a ghost, and the ghost plays it', () => {
    show(newState(CLASSIC, 0));
    expect(note()).toBe("You're dark");
    tap(11);
    expect([marks('selected'), marks('legal')]).toEqual([cells(11), cells(15, 16)]);
    tap(15);
    expect(marks('ghost')).toEqual(cells(15));
    expect(host.querySelectorAll('[data-tb-stroke]')).toHaveLength(1);
    expect(label(11)).toBe("c3: Sam's dark piece");
    tap(15);
    expect(played).toEqual(['11-15']);
  });
  it('aims the same piece elsewhere, or picks another', () => {
    show(newState(CLASSIC, 0));
    tap(11);
    tap(15);
    tap(16);
    expect(marks('ghost')).toEqual(cells(16));
    tap(10);
    expect([marks('ghost'), marks('selected'), marks('legal')]).toEqual([[], cells(10), cells(14, 15)]);
    expect(played).toEqual([]);
  });
  it('a chain without a choice needs two taps', () => {
    show(position({ A: [22], b: [19, 26, 27, 32] }, 0));
    tap(22);
    tap(31);
    expect([marks('ghost'), marks('threat'), note()]).toEqual([cells(15), cells(19, 26, 27), 'Takes 3 pieces']);
  });
  it('a fork stops, asks, and lets go again', () => {
    show(FORK);
    tap(9);
    tap(18);
    expect([marks('capture'), marks('ghost'), marks('threat')]).toEqual([cells(25, 27), cells(18), cells(14)]);
    expect(note()).toContain('Pick the next landing');
    expect(host.querySelector('[data-ck-note]')!.getAttribute('aria-live')).toBe('polite');
    tap(1);
    expect(said).toEqual([LINES.fork]);
    expect(marks('ghost')).toEqual(cells(18));
    act(() => host.querySelector<HTMLElement>('[data-ck-note] button')!.click());
    expect([marks('ghost'), marks('forced'), note()]).toEqual([[], cells(9), 'A jump is a must']);
    tap(9);
    tap(18);
    tap(9); // the first square takes it back too
    expect(marks('ghost')).toEqual([]);
    tap(9);
    tap(18);
    tap(27);
    expect([marks('ghost'), note()]).toEqual([cells(27), 'Takes 2 pieces']);
  });
  it('offers both ways round a circle', () => {
    show(position({ A: [6], b: [9, 10, 17, 18, 32] }, 0));
    tap(6);
    expect(marks('capture')).toEqual(cells(13, 15));
    tap(13);
    expect([marks('ghost'), note()]).toEqual([cells(6), 'Takes 4 pieces']);
  });
  it('drops an open route when the position changes', () => {
    show(FORK);
    tap(9);
    tap(18);
    act(() => update({ view: { ...FORK, ply: 2 } }));
    expect(marks('ghost')).toEqual([]);
    expect(note()).toBe('A jump is a must');
  });
});

describe('what it says', () => {
  it('rings the pieces that must jump and says so', () => {
    show(position({ a: [1, 12, 28], b: [6, 15, 16, 32] }, 0));
    expect(marks('forced')).toEqual(cells(1, 12));
    tap(28);
    expect([said, marks('selected')]).toEqual([[LINES.mustSome], []]);
    expect(label(12)).toBe("a3: Sam's dark piece, has to move");
  });
  it('rings stay when hints are off, dots do not', () => {
    show(newState(CLASSIC, 0), 0, { hints: false });
    tap(11);
    expect([marks('selected'), marks('legal')]).toEqual([cells(11), []]);
  });
  it('off turn and after the end nothing moves', () => {
    show(newState(CLASSIC, 0), 1);
    tap(22);
    expect([said, marks('selected'), note()]).toEqual([[LINES.notYet], [], "You're light"]);
    const over = game.apply(position({ a: [18], b: [23] }, 0), decode('18x27'), 0).state;
    show(over, 0, { view: over });
    act(() => update({ view: over }));
    tap(27);
    expect(said[1]).toBe(LINES.over);
    expect(marks('forced')).toEqual([]);
  });
  it('counts down to a level game', () => {
    show({ ...position({ A: [1], B: [32] }, 0), quiet: 60 });
    expect(note()).toBe('Level in 10 quiet moves each');
    act(() => update({ view: { ...position({ A: [1], B: [32] }, 0), quiet: 79 } }));
    expect(note()).toBe('Level in 1 quiet move each');
    act(() => update({ view: { ...position({ A: [1], B: [32] }, 0), quiet: 59 } }));
    expect(note()).toBe("You're dark");
  });
  it('promises a crown', () => {
    show(position({ a: [25], b: [12] }, 0));
    tap(25);
    tap(30);
    expect(note()).toBe('Gets a crown');
  });
  it('shows what each side has taken', () => {
    show({ ...newState(CLASSIC, 0), taken: [4, 0], takenKings: [1, 0] });
    expect(rowOfMine('me').getAttribute('aria-label')).toBe('Taken by Sam: 3 light pieces, 1 light crowned piece');
    expect(rowOfMine('me').textContent).toBe('31');
    expect(rowOfMine('other').getAttribute('aria-label')).toBe('Nothing taken by Robin yet');
  });
  it('plays a commit and reports back', async () => {
    const start = position({ a: [22], b: [19, 26, 27, 32] }, 0);
    const { events } = game.apply(start, decode('22x31'), 0);
    const done = vi.fn();
    show(start, 0, { onPlayed: done });
    await act(async () => {
      update({ playing: events, interactive: false });
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(done).toHaveBeenCalledTimes(1);
  });
  it.each([[true, 1], [undefined, 0]] as const)('says so when the table played my only reply (auto: %s)', async (auto, times) => {
    const mine = game.apply(newState(CLASSIC, 0), decode('10-14'), 0).state;
    const theirs = game.apply(mine, decode('23-18'), 1);
    const reply = game.apply(theirs.state, decode('14x23'), 0);
    history = [
      { n: 2, seat: 1, by: 'm1', move: decode('23-18'), events: theirs.events, at: 0 },
      { n: 3, seat: 0, by: 'm0', move: decode('14x23'), events: reply.events, at: 0, ...(auto ? { auto } : {}) },
    ] as TurnRecord<CkMove, CkEvent>[];
    const say = vi.fn();
    show(mine, 0, { say });
    // both moves came in one commit, and the shell only shows the position after them
    await act(async () => update({ view: reply.state }));
    expect(say).toHaveBeenCalledTimes(times);
  });
  it.each([1, 'off'] as const)('a chain of four at speed %s plays to its end and is announced', async (speed) => {
    const start = position({ A: [6], b: [9, 10, 17, 18, 32] }, 0);
    const { events } = game.apply(start, decode('6x13x22x15x6'), 0);
    const done = vi.fn();
    const say = vi.fn();
    show(start, 1, { onPlayed: done, say, comfort: { ...DEFAULT_COMFORT, speed } });
    const began = performance.now();
    act(() => update({ playing: events, interactive: false }));
    for (let i = 0; i < 80 && !done.mock.calls.length; i++) await act(() => new Promise<void>((resolve) => setTimeout(resolve, 100)));
    expect(done).toHaveBeenCalledTimes(1);
    expect(performance.now() - began).toBeGreaterThan(speed === 'off' ? -1 : 900);
    expect(say).toHaveBeenCalledWith(`Sam jumps four in a row, ${[6, 13, 22, 15, 6].map(nameOf).join(' to ')}.`);
  });
});
