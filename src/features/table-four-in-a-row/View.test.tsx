// @vitest-environment happy-dom
// The rack against hand-made props: what a tap means in every state, and what a finished rack shows.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ViewProps } from '@/kits/table-shell-kit';
import type { FourEvent, FourMove, FourState } from './rules';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
const fx = vi.hoisted(() => ({ play: vi.fn(), tap: vi.fn(), medium: vi.fn(), reduced: false }));
vi.mock('@/core/fx', async (original) => ({
  ...(await original<object>()), sfx: { play: fx.play }, haptics: { tap: fx.tap, light: vi.fn(), medium: fx.medium, success: vi.fn() }, useReducedMotion: () => fx.reduced,
}));
const COMFORT = { confirm: 'auto', speed: 1, leftHanded: false, ghost: 'on' };
vi.mock('@/kits/table-core-kit', async (original) => ({ ...(await original<object>()), useComfort: () => [COMFORT, vi.fn()] }));

const { View } = await import('./View');
const { CLASSIC, game } = await import('./rules');

type Props = ViewProps<FourState, FourMove, FourEvent>;
const play = (moves: string): FourState =>
  [...moves].reduce((s, m) => game.apply(s, game.decode!(m), s.turn).state, game.setup(CLASSIC, { seed: 'x', n: 0 }, { firstSeat: 0 }));

let root: Root;
let box: HTMLElement;
let calls: { propose: ReturnType<typeof vi.fn>; why: ReturnType<typeof vi.fn>; say: ReturnType<typeof vi.fn>; onPlayed: ReturnType<typeof vi.fn> };

function show(view: FourState, over: Partial<Props> & { mode?: string; outcome?: unknown } = {}): void {
  const { mode = 'partner', outcome = null, ...rest } = over;
  const me = rest.me ?? 0;
  const interactive = rest.interactive ?? (view.over === null && view.turn === me);
  const props = {
    session: { mode, outcome, seats: [{ who: me === 1 && mode === 'solo' ? 'tide' : 'm-sam' }, { who: me === 0 && mode === 'solo' ? 'tide' : 'm-robin' }], myTurn: view.turn === me }, view, me, interactive, legal: interactive ? game.legalMoves(view, me) : [], playing: null, proposed: null, ghost: null,
    hint: null, comfort: COMFORT, hints: false, cancel: vi.fn(), names: ['Sam', 'Robin'], lastEvents: null, policyFor: () => 'preview',
    phase: view.over ? 'over' : interactive ? 'play' : 'waiting', ...calls, ...rest,
  } as unknown as Props;
  act(() => root.render(<View {...props} />));
}
const all = (sel: string): HTMLElement[] => [...box.querySelectorAll<HTMLElement>(sel)];
const aims = (): HTMLElement[] => all('[aria-label="Pick a column"] button');
const marked = (kind: string): number[] => all(`[data-tb-mark="${kind}"]`).map((el) => Number(el.dataset.tbMarkCell)).sort((a, b) => a - b);
const click = (el: HTMLElement | undefined): void => act(() => el!.click());
const wait = (n: number): Promise<void> => act(async () => { await vi.advanceTimersByTimeAsync(n); });
const pointer = (type: string, x: number, y: number): void => act(() => {
  aims()[0]!.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1, isPrimary: true, button: 0 }));
});

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  for (const f of [fx.play, fx.tap, fx.medium]) f.mockClear();
  fx.reduced = false;
  calls = { propose: vi.fn(), why: vi.fn(), say: vi.fn(), onPlayed: vi.fn() };
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
  // the aim row and the rack: 700 wide, 648 high
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(() => ({ left: 0, top: 0, right: 700, bottom: 648, width: 700, height: 648, x: 0, y: 0, toJSON: () => ({}) }));
});
afterEach(() => {
  act(() => root.unmount());
  box.remove();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('a tap', () => {
  it('on a button or anywhere in a column proposes that column', () => {
    show(play('33'));
    expect(aims().map((b) => b.getAttribute('aria-label'))[3]).toBe('Column 4, 2 of 6 filled');
    click(aims()[3]);
    click(all('button[data-tb-cell="35"]')[0]);
    expect(calls.propose.mock.calls).toEqual([[{ t: 'drop', col: 3 }], [{ t: 'drop', col: 5 }]]);
  });
  it('on a full column explains itself and proposes nothing', () => {
    show(play('333333'));
    expect(aims()[3]!.getAttribute('aria-label')).toBe('Column 4, full');
    expect(aims()[3]!.getAttribute('aria-disabled')).toBe('true');
    click(aims()[3]);
    expect(calls.why).toHaveBeenCalledWith('Column 4 is full, six discs high. Pick another.');
    expect(calls.propose).not.toHaveBeenCalled();
  });
  it('out of turn gets one kind line every two seconds', async () => {
    show(play('3'));
    const cell = all('button[data-tb-cell="0"]')[0];
    click(cell);
    click(cell);
    expect(calls.say.mock.calls).toEqual([["It's Robin's drop."]]);
    await wait(2100);
    click(cell);
    expect(calls.say).toHaveBeenCalledTimes(2);
    expect(calls.propose).not.toHaveBeenCalled();
  });
});

describe('aiming', () => {
  it('shows the proposal above the rack and where it would land', () => {
    show(play('33'), { proposed: { t: 'drop', col: 3 } });
    expect(marked('ghost')).toEqual([20]);
    expect(all('[data-aim="mine"]')[0]!.dataset.aimCol).toBe('3');
    expect(aims()[3]!.getAttribute('aria-pressed')).toBe('true');
    expect(all('[data-disc]')).toHaveLength(2);
  });
  it('follows a finger, and proposes once where it is lifted', () => {
    show(play(''));
    pointer('pointerdown', 50, 100);
    pointer('pointermove', 250, 100);
    pointer('pointermove', 450, 100);
    expect(all('[data-aim="mine"]')[0]!.dataset.aimCol).toBe('4');
    expect(calls.propose).not.toHaveBeenCalled();
    pointer('pointerup', 450, 100);
    expect(calls.propose.mock.calls).toEqual([[{ t: 'drop', col: 4 }]]);
    expect(fx.play.mock.calls.map((c) => c[0])).toEqual(['tick', 'tick']);
  });
  it('lets go when the finger leaves the rack or the system takes over', () => {
    show(play(''));
    pointer('pointerdown', 50, 100);
    pointer('pointermove', 250, -30);
    pointer('pointerup', 250, -30);
    pointer('pointerdown', 50, 100);
    pointer('pointermove', 250, 100);
    pointer('pointercancel', 250, 100);
    expect(calls.propose).not.toHaveBeenCalled();
    expect(all('[data-aim]')).toHaveLength(0);
  });
  it("shows a partner's aim as a dashed disc, and only above the rack", () => {
    show(play('3'), { ghost: { t: 'drop', col: 5 } });
    expect(all('[data-aim="ghost"]')[0]!.dataset.aimCol).toBe('5');
    expect(marked('ghost')).toEqual([]);
  });
});

describe('learner marks', () => {
  it('dots for every open column, a warning where the Tide would win, and the Tide its own suggestion', () => {
    show(play('343437'.slice(0, 5)), { me: 1, mode: 'solo', hints: true });
    expect(all('[data-tide-disc]')).toHaveLength(3);
    expect(marked('threat')).toEqual([21]);
    expect(marked('legal')).toEqual([0, 6, 12, 26, 30, 36]);
    expect(calls.say.mock.calls).toEqual([['The Tide is one disc from a line. Column 4 stops it.']]);
    show(play('34343'), { me: 1, mode: 'solo', hint: { t: 'drop', col: 3 } });
    expect(marked('hint')).toEqual([21]);
  });
  it('no warning against a partner', () => {
    show(play('34343'), { me: 1, hints: true });
    expect(marked('threat')).toEqual([]);
    expect(calls.say).not.toHaveBeenCalled();
  });
});

describe('the end', () => {
  it('marks every disc of a long line, and both lines of a double', () => {
    show(play('0011224455663'));
    expect(marked('win')).toEqual([0, 6, 12, 18, 24, 30, 36]);
    show(play('3465503444303'));
    expect(marked('win')).toEqual([18, 19, 20, 21, 26, 31, 36]);
    expect(all('[data-win-stroke="2"]')).toHaveLength(1);
    expect(all('button[data-tb-cell]')).toHaveLength(0);
    expect(box.querySelector('[aria-label="Pick a column"]')!.className).toContain('invisible');
  });
  it('a match that was called off, or shelved, rests without a line', () => {
    show(play('343'), { interactive: false, phase: 'over', outcome: { kind: 'win', winner: 0, reason: 'called' } });
    expect(all('button[data-tb-cell]')).toHaveLength(0);
    expect(all('[data-win-stroke]')).toHaveLength(0);
    show(play('343'), { interactive: false, phase: 'shelved' });
    expect(all('button[data-tb-cell]')).toHaveLength(0);
    expect(all('[data-disc]')).toHaveLength(3);
  });
});

describe('playback', () => {
  it('leaving the table in the middle ends the show', async () => {
    show(before, { me: 0, interactive: false, playing: events, phase: 'waiting' });
    act(() => root.render(null));
    await wait(3000);
    expect(fx.play).not.toHaveBeenCalled();
  });
  const before = play('343434');
  const { events } = game.apply(before, { t: 'drop', col: 3 }, 0);
  it('hovers a disc that is not mine, lets it fall, draws the line, and is done in time', async () => {
    show(before, { me: 1, interactive: false, playing: events, phase: 'catchup' });
    expect(all('[data-aim="hover"]')[0]!.dataset.aimCol).toBe('3');
    await wait(310);
    expect(all('[data-aim]')).toHaveLength(0);
    expect(all('[data-disc="3.3"]')).toHaveLength(1);
    await wait(700);
    expect(all('[data-win-stroke="1"]')).toHaveLength(1);
    expect(calls.onPlayed).not.toHaveBeenCalled();
    await wait(790);
    expect(calls.onPlayed).toHaveBeenCalledTimes(1);
    expect(fx.play.mock.calls.map((c) => c[0])).toEqual(['place', 'pop']);
  });
  it('my own disc falls at once', () => {
    show(before, { me: 0, interactive: false, playing: events, phase: 'waiting' });
    expect(all('[data-aim]')).toHaveLength(0);
    expect(all('[data-disc="3.3"]')).toHaveLength(1);
  });
  it('with reduced motion nothing hovers or bobs', async () => {
    fx.reduced = true;
    show(before, { me: 1, interactive: false, playing: events, phase: 'catchup' });
    expect(all('[data-aim]')).toHaveLength(0);
    await wait(1200);
    expect(calls.onPlayed).toHaveBeenCalledTimes(1);
    show(play('33'), { proposed: { t: 'drop', col: 3 } });
    expect(all('.four-bob, .four-slide, .four-draw')).toHaveLength(0);
  });
  it('after a skip the old move makes no more sound', async () => {
    show(before, { me: 1, interactive: false, playing: events, phase: 'catchup' });
    await wait(100);
    show(play('3434343'), { me: 1 });
    await wait(3000);
    expect(fx.play).not.toHaveBeenCalled();
    expect(all('[data-aim]')).toHaveLength(0);
  });
});
