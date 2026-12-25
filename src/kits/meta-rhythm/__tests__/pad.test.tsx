// @vitest-environment happy-dom
// The pad's gesture: two seconds commit, letting go or sliding off does not, and one tap is enough when asked for.
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const press = vi.hoisted(() => vi.fn(async () => {}));
vi.mock('../pawhold', async (original) => ({ ...(await original<typeof import('../pawhold')>()), pressPaw: press }));
const { PawHoldPad } = await import('../components/PawHoldPad');
const { setPref } = await import('@/core/prefs');
const { PREFS } = await import('../config');

let root: Root;
let host: HTMLElement;
const pad = () => host.querySelector<HTMLButtonElement>('button.mr-pad')!;
const caption = () => host.querySelector('[role="status"]')!.textContent;
const at = (type: string, x = 72, y = 72) =>
  act(() => void pad().dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: x, clientY: y, button: 0 })));
const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

beforeEach(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  press.mockClear();
  setPref(PREFS.pawOneTap, false);
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(async () => root.render(<PawHoldPad />));
  pad().getBoundingClientRect = () => new DOMRect(0, 0, 144, 144);
  pad().setPointerCapture = () => {};
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe('PawHoldPad', () => {
  it('commits at two seconds, finger down or not, and only once', async () => {
    at('pointerdown');
    expect(caption()).toContain('Keep holding');
    await pass(1999);
    expect(press).not.toHaveBeenCalled();
    await pass(1);
    expect(press).toHaveBeenCalledTimes(1);
    at('pointerup');
    await pass(3000);
    expect(press).toHaveBeenCalledTimes(1);
  });
  it('records nothing when let go early, says so kindly once, then offers a tap', async () => {
    at('pointerdown');
    await pass(1500);
    at('pointerup');
    await pass(3000);
    expect(press).not.toHaveBeenCalled();
    expect(caption()).toBe('Almost. Hold a moment longer.');
    at('pointerdown');
    await pass(500);
    at('pointerup');
    expect(caption()).toBe('Hold to leave your print.');
    const offer = [...host.querySelectorAll('button')].find((b) => b.textContent === 'Tap instead')!;
    act(() => offer.click());
    expect(caption()).toBe('Tap to leave your print.');
  });
  it('forgives a slide of 24 px past the edge, not more', async () => {
    at('pointerdown');
    at('pointermove', 144 + 23, 72);
    expect(caption()).toContain('Keep holding');
    at('pointermove', 144 + 25, 72);
    await pass(3000);
    expect(press).not.toHaveBeenCalled();
  });
  it('fills by itself after one tap, and a second tap stops it', async () => {
    act(() => setPref(PREFS.pawOneTap, true));
    act(() => pad().click());
    await pass(800);
    act(() => pad().click());
    await pass(3000);
    expect(press).not.toHaveBeenCalled();
    act(() => pad().click());
    await pass(2000);
    expect(press).toHaveBeenCalledTimes(1);
  });
  it('fills from a keyboard click even when holding is the setting', async () => {
    act(() => pad().click()); // detail 0, as from Enter, Space or a screen reader
    await pass(2000);
    expect(press).toHaveBeenCalledTimes(1);
  });
});
