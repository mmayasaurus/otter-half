// @vitest-environment happy-dom
import { StrictMode, act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fx = vi.hoisted(() => ({ reduced: false, speed: 1 as 0.5 | 1 | 2 | 'off', skin: 'default', numerals: false }));

vi.mock('@/core/fx', () => ({
  sfx: { play: vi.fn(), tone: vi.fn() },
  haptics: { tap: vi.fn(), light: vi.fn(), medium: vi.fn() },
  useReducedMotion: () => fx.reduced,
}));
vi.mock('@/core/services', () => ({ useMySetting: () => [fx.numerals, () => {}] }));
vi.mock('@/kits/table-core-kit', async (original) => ({
  ...(await original<object>()),
  useComfort: () => [{ speed: fx.speed, diceSkin: fx.skin }, () => {}],
}));
// The timeline is what is tested here; the transforms themselves need a real browser.
vi.mock('./animate', () => {
  const none = () => () => {};
  return { tumble: vi.fn(none), tumbleOn: none, pop: none, wobble: vi.fn(none), breathe: vi.fn(none), fadeIn: vi.fn(none), nudge: vi.fn(none), flipHalf: vi.fn(none) };
});

import { haptics, sfx } from '@/core/fx';
import * as animate from './animate';
import { Die } from './Die';
import { DiceTray, type DiceTrayProps } from './DiceTray';
import { PipFace } from './PipFace';
import { RollButton } from './RollButton';
import { RollHistory } from './RollHistory';
import { roll } from './fixtures';
import { HIDDEN } from './types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// The clock in these tests is fake; this only allows for a busy machine.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

let host: HTMLElement;
let root: Root;
const show = (ui: ReactElement) => act(() => root.render(ui));
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const tray = (p: Partial<DiceTrayProps>) => show(<DiceTray dice={[1, 2, 3, 4, 5]} {...p} />);
const labels = () => [...host.querySelectorAll('[data-slot] [aria-label]')].map((el) => el.getAttribute('aria-label'));
/** Pips drawn in each slot; -1 for a face-down die. */
const drawn = () =>
  [...host.querySelectorAll('[data-slot]')].map((s) => (s.querySelector('path[d^="M22"]') ? -1 : s.querySelectorAll('circle[r="8.5"]').length));
const tap = (el: Element | null | undefined) => act(() => (el as HTMLElement).click());

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  Object.assign(fx, { reduced: false, speed: 1, skin: 'default', numerals: false });
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe('DiceTray tumble', () => {
  it('moves only free dice, settles one by one and calls onSettled exactly once', () => {
    const onSettled = vi.fn();
    const p = { held: [true, false, true, false, false], onSettled };
    tray({ ...p, dice: [6, 2, 6, 4, 5], rollId: 1 });
    tray({ ...p, dice: [6, 1, 6, 1, 1], rollId: 2, rolling: true });
    expect(animate.tumble).toHaveBeenCalledTimes(3);
    expect(haptics.light).toHaveBeenCalledTimes(1);
    expect([drawn()[0], drawn()[2]]).toEqual([6, 6]);
    expect(drawn()[1]).not.toBe(1); // the real value is not shown while the die is in the air
    expect(labels()).toEqual(['die 1, showing 6, held', 'die 2, rolling', 'die 3, showing 6, held', 'die 4, rolling', 'die 5, rolling']);

    wait(499);
    expect(labels()[1]).toBe('die 2, rolling');
    wait(1);
    expect(labels()[1]).toBe('die 2, showing 1');
    expect(labels()[4]).toBe('die 5, rolling');
    wait(80);
    expect(drawn()).toEqual([6, 1, 6, 1, 1]);
    expect(onSettled).not.toHaveBeenCalled();
    tray({ ...p, dice: [6, 1, 6, 1, 1], rollId: 2, rolling: true }); // a re-render never restarts it
    wait(120);
    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(haptics.tap).toHaveBeenCalledTimes(1);
    expect(sfx.play).toHaveBeenCalledTimes(3);
    wait(5000);
    tray({ ...p, dice: [6, 1, 6, 1, 1], rollId: 2, rolling: false });
    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(animate.tumble).toHaveBeenCalledTimes(3);
  });

  it('clicks once for every die at 2×, spaced so the platform keeps each one', () => {
    const at: number[] = [];
    let ms = 0;
    vi.mocked(sfx.play).mockImplementation(() => void at.push(ms));
    tray({ dice: [1, 2, 3, 4, 5, 6], rolling: true, rollId: 1, speed: 2 });
    for (ms = 1; ms < 1000; ms++) wait(1);
    vi.mocked(sfx.play).mockReset();
    expect(at).toEqual([250, 282, 314, 346, 378, 410]);
  });

  it('jumps to the end when skipped, still calling onSettled once and silencing the rest', () => {
    const onSettled = vi.fn();
    tray({ rolling: true, rollId: 1, onSettled });
    wait(100);
    tray({ rolling: false, rollId: 1, onSettled });
    expect(drawn()).toEqual([1, 2, 3, 4, 5]);
    expect(onSettled).toHaveBeenCalledTimes(1);
    vi.mocked(sfx.tone).mockClear();
    wait(5000);
    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(sfx.tone).not.toHaveBeenCalled();
    expect(sfx.play).not.toHaveBeenCalled();
  });

  it('drops the old tumble without a call when a new roll arrives', () => {
    const onSettled = vi.fn();
    tray({ rolling: true, rollId: 1, onSettled });
    wait(400);
    tray({ rolling: true, rollId: 2, dice: [6, 6, 6, 6, 6], onSettled });
    wait(400);
    expect(onSettled).not.toHaveBeenCalled();
    wait(400);
    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(drawn()).toEqual([6, 6, 6, 6, 6]);
  });

  it('calls nothing after unmounting', () => {
    const onSettled = vi.fn();
    tray({ rolling: true, rollId: 1, onSettled });
    show(<p />);
    wait(5000);
    expect(onSettled).not.toHaveBeenCalled();
  });

  it('survives strict mode with a single settle', () => {
    const onSettled = vi.fn();
    show(<StrictMode><DiceTray dice={[1, 2]} rolling rollId={1} onSettled={onSettled} /></StrictMode>);
    wait(5000);
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it('settles on the next frame when nothing can move or animation is off', () => {
    const onSettled = vi.fn();
    tray({ rolling: true, rollId: 1, onSettled, held: [true, true, true, true, true] });
    expect(onSettled).not.toHaveBeenCalled();
    wait(20);
    expect(onSettled).toHaveBeenCalledTimes(1);
    tray({ rolling: true, rollId: 2, onSettled, speed: 'off', dice: [6, 6, 6, 6, 6] });
    expect(drawn()).toEqual([6, 6, 6, 6, 6]);
    wait(20);
    expect(onSettled).toHaveBeenCalledTimes(2);
    expect(sfx.play).not.toHaveBeenCalled();
    expect(sfx.tone).not.toHaveBeenCalled();
  });

  it('is twice as quick at 2×, from the comfort setting', () => {
    fx.speed = 2;
    const onSettled = vi.fn();
    tray({ rolling: true, rollId: 1, onSettled });
    wait(389);
    expect(onSettled).not.toHaveBeenCalled();
    wait(1);
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it('cross-fades within 200 ms under reduced motion', () => {
    fx.reduced = true;
    const onSettled = vi.fn();
    tray({ rolling: true, rollId: 1, onSettled });
    expect(animate.tumble).not.toHaveBeenCalled();
    expect(animate.fadeIn).toHaveBeenCalledTimes(5);
    expect(labels()[0]).toBe('die 1, showing 1');
    wait(200);
    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(sfx.tone).not.toHaveBeenCalled();
  });

  it('keeps hidden dice hidden, and stays quiet when asked', () => {
    tray({ dice: [HIDDEN, HIDDEN], rolling: true, rollId: 1, sound: false });
    for (let t = 0; t < 10; t++) {
      expect(drawn()).toEqual([-1, -1]);
      wait(70);
    }
    expect(sfx.play).not.toHaveBeenCalled();
    expect(sfx.tone).not.toHaveBeenCalled();
    expect(haptics.light).toHaveBeenCalled();
  });

  it('announces a settled roll only when asked', () => {
    const p = { dice: [6, 6, 3, 2, 1], held: [true, true], rollId: 1 };
    tray({ ...p, rolling: true });
    wait(1000);
    expect(host.querySelector('[role=status]')).toBeNull();
    tray({ ...p, announce: true, rollId: 2, rolling: true });
    wait(1000);
    expect(host.querySelector('[role=status]')?.textContent).toBe('Rolled 3, 2, 1. Held: 6, 6.');
  });
});

describe('DiceTray at rest', () => {
  it('turns hidden dice over one after another', () => {
    const onSettled = vi.fn();
    tray({ dice: [HIDDEN, HIDDEN], onSettled });
    tray({ dice: [2, 5], onSettled });
    expect(drawn()).toEqual([-1, -1]);
    wait(110);
    expect(drawn()).toEqual([2, -1]);
    wait(60);
    expect(drawn()).toEqual([2, 5]);
    expect(vi.mocked(sfx.play).mock.calls).toEqual([['flip', { volume: 0.4 }], ['flip', { volume: 0.4 }]]);
    wait(2000);
    expect(onSettled).not.toHaveBeenCalled();
  });

  it('toggles free dice and explains the rest', () => {
    const onToggle = vi.fn();
    const onWhy = vi.fn();
    tray({ dice: [1, 2, 0, 4, 5], onToggle, onWhy, held: [true], locked: [false, true], selectable: [true, true, true, false, true] });
    const buttons = [...host.querySelectorAll('button')];
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false', 'false', 'false']);
    expect(labels()).toEqual(['die 1, showing 1, held', 'die 2, showing 2, kept', 'die 3, empty', 'die 4, showing 4', 'die 5, showing 5']);
    buttons.forEach(tap);
    expect(onToggle.mock.calls).toEqual([[0], [4]]);
    expect(onWhy.mock.calls).toEqual([[1], [2], [3]]);
    expect(animate.nudge).toHaveBeenCalledTimes(3);
    expect(host.textContent).toBe('heldkept');
  });

  it('wobbles while the commit is in flight and ignores taps', () => {
    const onToggle = vi.fn();
    const onWhy = vi.fn();
    tray({ shaking: true, onToggle, onWhy, held: [true] });
    expect(animate.wobble).toHaveBeenCalledTimes(4);
    [...host.querySelectorAll('button')].forEach(tap);
    expect(onToggle).not.toHaveBeenCalled();
    expect(onWhy).not.toHaveBeenCalled();
    expect(drawn()).toEqual([1, 2, 3, 4, 5]);
  });

  it('never shows an unconfirmed roll, even when it is handed one while waiting', () => {
    const tilts = () => [...host.querySelectorAll<HTMLElement>('[data-slot] span[style*="rotate"]')].map((el) => el.style.transform);
    tray({ dice: [6, 2, HIDDEN], rollId: 1 });
    const before = tilts();
    tray({ dice: [6, 5, 1], rollId: 2, shaking: true }); // a session view that already includes my roll
    wait(2000);
    expect(drawn()).toEqual([6, 2, -1]);
    expect([...host.querySelectorAll('[data-slot]')].map((s) => s.getAttribute('data-value'))).toEqual(['6', '2', '-1']);
    expect(labels()).toEqual(['die 1, showing 6', 'die 2, showing 2', 'die 3, hidden']);
    expect(tilts()).toEqual(before);
    tray({ dice: [6, 2, HIDDEN], rollId: 1 }); // refused: back as it was, and nothing flips
    expect(drawn()).toEqual([6, 2, -1]);
    tray({ dice: [6, 5, 1], rollId: 2, shaking: true });
    tray({ dice: [6, 5, 1], rollId: 2, rolling: true }); // confirmed: now it tumbles
    expect(animate.tumble).toHaveBeenCalledTimes(3);
    wait(2000);
    expect(drawn()).toEqual([6, 5, 1]);
    expect(animate.flipHalf).not.toHaveBeenCalled();
  });

  it('shows badges, ghosts and nothing for an empty tray', () => {
    tray({ held: [true], locked: [false, true], ghostHeld: [true, false, true] });
    expect([...host.querySelectorAll('[data-badge]')].map((b) => b.getAttribute('data-badge'))).toEqual(['held', 'locked']);
    expect(host.querySelectorAll('[data-ghost]')).toHaveLength(1); // a die already held needs no ghost
    tray({ dice: [] });
    expect(host.querySelectorAll('[data-slot]')).toHaveLength(0);
  });

  it('draws bad values as empty slots and at most twelve dice, with a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    tray({ dice: [2.5, 99, -4, 3] });
    expect(labels()).toEqual(['die 1, empty', 'die 2, empty', 'die 3, empty', 'die 4, showing 3']);
    tray({ dice: new Array<number>(14).fill(1) });
    expect(host.querySelectorAll('[data-slot]')).toHaveLength(12);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});

describe('Die and PipFace', () => {
  const pips = (value: number) => {
    show(<Die value={value} />);
    return host.querySelectorAll('circle[r="8.5"]').length;
  };

  it('draws each face', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].map(pips)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(pips(12)).toBe(0);
    expect(host.querySelector('text')?.textContent).toBe('12');
    expect(pips(0)).toBe(0);
    expect(host.querySelector('rect[stroke-dasharray]')).not.toBeNull();
    expect(host.querySelector('[role=img]')?.getAttribute('aria-label')).toBe('empty');
    expect(pips(HIDDEN)).toBe(0);
    expect(host.querySelector('[role=img]')?.getAttribute('aria-label')).toBe('hidden die');
  });

  it('adds numerals when the member wants them', () => {
    fx.numerals = true;
    expect(pips(4)).toBe(4);
    expect(host.querySelector('text')?.textContent).toBe('4');
  });

  it('leaves the numerals off while dice are in the air', () => {
    fx.numerals = true;
    tray({ dice: [3, 4], held: [true], rolling: true, rollId: 1 });
    wait(100);
    expect([...host.querySelectorAll('text')].map((t) => t.textContent)).toEqual(['3']);
    wait(2000);
    expect([...host.querySelectorAll('text')].map((t) => t.textContent)).toEqual(['3', '4']);
  });

  it('is a button only with onTap, and not while rolling or locked', () => {
    const onTap = vi.fn();
    show(<Die value={4} />);
    expect(host.querySelector('button')).toBeNull();
    show(<Die value={4} held onTap={onTap} />);
    expect(host.querySelector('button')?.getAttribute('aria-label')).toBe('die showing 4, held');
    tap(host.querySelector('button'));
    expect(onTap).toHaveBeenCalledTimes(1);
    show(<Die value={4} rolling onTap={onTap} />);
    tap(host.querySelector('button'));
    show(<Die value={4} locked onTap={onTap} />);
    tap(host.querySelector('button'));
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it('flickers until rolling stops, then shows the value', () => {
    show(<Die value={6} rolling />);
    wait(140);
    show(<Die value={6} />);
    expect(host.querySelectorAll('circle[r="8.5"]')).toHaveLength(6);
  });

  it('PipFace is pips and nothing else', () => {
    show(<PipFace value={5} size={18} />);
    expect(host.querySelectorAll('rect')).toHaveLength(0);
    expect(host.querySelectorAll('circle')).toHaveLength(5);
    expect(host.querySelector('circle')?.getAttribute('fill')).toBe('currentColor');
    expect(host.querySelector('svg')?.getAttribute('aria-label')).toBe('5 pips');
    show(<PipFace value={0} size={18} />);
    expect(host.querySelector('svg')?.getAttribute('aria-label')).toBe('blank');
    show(<PipFace value={3} size={18} decorative />);
    expect(host.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('RollButton', () => {
  it('says what a roll is and rolls once for a double tap', () => {
    const onRoll = vi.fn();
    show(<RollButton left={2} onRoll={onRoll} />);
    const button = host.querySelector('button')!;
    expect(button.textContent).toBe('Roll · 2 left');
    expect(button.getAttribute('aria-label')).toBe("Roll · 2 left. A roll can't be taken back.");
    expect(host.textContent).toContain("A roll can't be taken back.");
    tap(button);
    tap(button);
    expect(onRoll).toHaveBeenCalledTimes(1);
    wait(1500);
    tap(button);
    expect(onRoll).toHaveBeenCalledTimes(2);
  });

  it('unlocks as soon as the roll is through', () => {
    const onRoll = vi.fn();
    const at = (busy: boolean) => show(<RollButton busy={busy} onRoll={onRoll} />);
    at(false);
    tap(host.querySelector('button'));
    at(true);
    tap(host.querySelector('button'));
    at(false);
    tap(host.querySelector('button'));
    expect(onRoll).toHaveBeenCalledTimes(2);
  });

  it('is off at zero rolls', () => {
    show(<RollButton left={0} caption={false} onRoll={() => {}} />);
    expect(host.querySelector('button')?.disabled).toBe(true);
    expect(host.textContent).toBe('No rolls left');
  });
});

describe('RollHistory', () => {
  const rolls = [roll(1, 0, [6, 6, 3]), roll(2, 1, [1, 2, 2]), roll(3, 0, [6, 6, 5], [true, true, false])];
  const rows = () => [...host.querySelectorAll('li')].map((li) => li.querySelector('.sr-only')?.textContent ?? li.textContent);

  it('lists newest first and tags the luckiest', () => {
    show(<RollHistory rolls={rolls} names={['Sam', 'Robin']} highlight={[1]} />);
    expect(rows()).toEqual([
      'Roll 3. Sam kept 6 and 6, and rolled a 5.',
      'Roll 2. Robin rolled 1, 2 and 2.',
      'Roll 1. Sam rolled 6, 6 and 3. Luckiest roll.',
    ]);
  });

  it('counts what it leaves out, at the older end', () => {
    show(<RollHistory rolls={rolls} names={['Sam', 'Robin']} max={1} />);
    expect(rows()).toEqual(['Roll 3. Sam kept 6 and 6, and rolled a 5.', 'and 2 earlier rolls']);
    show(<RollHistory rolls={rolls} names={['Sam', 'Robin']} max={2} order="oldest" />);
    expect(rows()[0]).toBe('and 1 earlier roll');
    expect(rows()[2]).toContain('Roll 3.');
  });

  it('has a line for no rolls', () => {
    show(<RollHistory rolls={[]} names={['Sam', 'Robin']} />);
    expect(host.textContent).toBe('No rolls yet. The dice are warming up.');
  });
});
