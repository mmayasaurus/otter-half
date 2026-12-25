// @vitest-environment happy-dom
import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getPref, setPref } from '@/core/prefs';
import { ActionButton, DPad, dpadDirections } from './controls';
import { GameHud, GameOver, PauseOverlay } from './hud';
import { createInput } from './input';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});
const show = (ui: ReactElement) => act(() => root.render(ui));
const button = (name: string) =>
  [...host.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').trim().startsWith(name))!;
const press = (el: Element, type: string, x = 0, y = 0) =>
  act(() => void el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 3, pointerType: 'touch', clientX: x, clientY: y })));

describe('HUD components', () => {
  it('GameHud shows slots and a pause button', () => {
    const onPause = vi.fn();
    show(<GameHud slots={[{ label: 'Score', value: 120 }, { label: 'Time', value: '0:42' }]} onPause={onPause} />);
    expect([...host.querySelectorAll('dt, dd')].map((n) => n.textContent)).toEqual(['Score', '120', 'Time', '0:42']);
    act(() => button('Pause').click());
    expect(onPause).toHaveBeenCalledTimes(1);
    show(<GameHud onPause={onPause} paused />);
    expect(button('Resume')).toBeTruthy();
  });

  it('PauseOverlay resumes with its button or Escape, and its switches change the preferences', () => {
    const onResume = vi.fn();
    show(<PauseOverlay open={false} onResume={onResume} />);
    expect(host.querySelector('[role=dialog]')).toBeNull();
    show(<PauseOverlay open onResume={onResume} onRestart={() => undefined} />);
    const dialog = host.querySelector<HTMLElement>('[role=dialog]')!;
    expect(document.activeElement).toBe(dialog);
    act(() => button('Keep playing').click());
    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    act(() => void dialog.dispatchEvent(escape));
    expect(onResume).toHaveBeenCalledTimes(2);
    expect(escape.defaultPrevented).toBe(true);
    expect(button('Leave game')).toBeUndefined();
    act(() => button('Sound').click());
    expect(getPref('sound', true)).toBe(false);
    expect(button('Sound').getAttribute('aria-checked')).toBe('false');
    act(() => setPref('sound', true));
  });

  it('GameOver lists real rewards only and puts the rematch first', () => {
    const onRematch = vi.fn();
    show(
      <GameOver open outcome="win" score={0} best={90} rewards={{ shells: 1, pearls: 0, xp: 5 }} onAgain={() => undefined} onRematch={onRematch} onExit={() => undefined} effects={false} />,
    );
    expect(host.querySelector('h2')!.textContent).toBe('You did it!');
    expect(host.querySelector('[data-testid=game-over-score]')!.textContent).toBe('0');
    expect([...host.querySelectorAll('li')].map((n) => n.textContent)).toEqual([expect.stringContaining('+1 Shell'), expect.stringContaining('+5 Bond')]);
    expect([...host.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Rematch', 'Play again', 'Done']);
    expect(host.textContent).toContain('Best 90');
    act(() => button('Rematch').click());
    expect(onRematch).toHaveBeenCalledTimes(1);
    show(<GameOver open newBest score={9} best={9} rewards={{ shells: 0 }} effects={false} />);
    expect(host.textContent).toContain('New best!');
    expect(host.querySelector('ul')).toBeNull();
  });
});

describe('on-screen controls', () => {
  it('maps a touch on the pad to directions', () => {
    expect(dpadDirections(0, 0, 70, false)).toEqual([]);
    expect(dpadDirections(50, 10, 70, false)).toEqual(['right']);
    expect(dpadDirections(-10, -50, 70, false)).toEqual(['up']);
    expect(dpadDirections(40, 40, 70, true)).toEqual(['right', 'down']);
    expect(dpadDirections(50, 5, 70, true)).toEqual(['right']);
  });

  it('DPad feeds an input, follows a sliding thumb and lets go', () => {
    const input = createInput(document.createElement('div'), { keyboard: false });
    const dirs: string[] = [];
    show(<DPad input={input} onPress={(d) => dirs.push(d)} onRelease={(d) => dirs.push(`-${d}`)} />);
    const pad = host.querySelector('[role=group]')!; // zero-sized in the test DOM, so its centre is 0,0
    press(pad, 'pointerdown', 40, 0);
    expect(input.axisX()).toBe(1);
    press(pad, 'pointermove', 0, 40);
    expect([input.axisX(), input.axisY()]).toEqual([0, 1]);
    press(pad, 'pointerup', 0, 40);
    expect(input.axisY()).toBe(0);
    expect(dirs).toEqual(['right', '-right', 'down', '-down']);
    press(pad, 'pointerdown', 40, 0);
    show(<DPad input={input} disabled />);
    expect(input.axisX()).toBe(0);
  });

  it('ActionButton holds its action, repeats, and releases on unmount', () => {
    vi.useFakeTimers();
    const input = createInput(document.createElement('div'), { keyboard: false });
    const onPress = vi.fn();
    show(<ActionButton label="Jump" action="a" input={input} onPress={onPress} repeat={{ delay: 200, interval: 50 }} />);
    press(button('Jump'), 'pointerdown');
    expect(input.held('a')).toBe(true);
    act(() => void vi.advanceTimersByTime(310));
    expect(onPress).toHaveBeenCalledTimes(4); // press, 200, 250, 300 ms
    show(<div />);
    expect(input.held('a')).toBe(false);
    act(() => void vi.advanceTimersByTime(500));
    expect(onPress).toHaveBeenCalledTimes(4);
    vi.useRealTimers();
  });
});
