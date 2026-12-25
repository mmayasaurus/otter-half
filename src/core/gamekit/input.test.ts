// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInput, type ActionInput, type Input } from './input';

let input: Input | null = null;
afterEach(() => {
  input?.destroy();
  document.body.innerHTML = '';
});

function surface(): HTMLElement {
  const el = document.createElement('div');
  el.style.touchAction = 'pan-y';
  document.body.append(el);
  return el;
}
const pointer = (el: HTMLElement, type: string, x: number, y: number, id = 1) => {
  const e = new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, clientX: x, clientY: y, pointerType: 'touch' });
  el.dispatchEvent(e);
  return e;
};
const key = (target: EventTarget, type: string, code: string, init: KeyboardEventInit = {}) => {
  const e = new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(e);
  return e;
};

describe('createInput', () => {
  it('turns pointer events into gestures in local coordinates', () => {
    const el = surface();
    const onTap = vi.fn();
    const onDrag = vi.fn();
    input = createInput(el, { onTap, onDragStart: onDrag, toLocal: (x, y) => ({ x: x / 2, y: y / 2 }) });
    pointer(el, 'pointerdown', 100, 40);
    pointer(el, 'pointerup', 100, 40);
    expect(onTap.mock.calls[0]![0]).toMatchObject({ x: 50, y: 20, pointerType: 'touch' });
    pointer(el, 'pointerdown', 100, 40);
    pointer(el, 'pointermove', 112, 40); // 12 CSS px = past the threshold, though only 6 local units
    expect(onDrag).toHaveBeenCalledTimes(1);
    expect(input.pointers.size).toBe(1);
    input.reset();
    expect(input.pointers.size).toBe(0);
  });

  it('blocks scrolling and restores the element on destroy', () => {
    const el = surface();
    input = createInput(el);
    expect(el.style.touchAction).toBe('none');
    const touch = new Event('touchmove', { cancelable: true, bubbles: true });
    el.dispatchEvent(touch);
    expect(touch.defaultPrevented).toBe(true);
    const onTap = vi.fn();
    input.on('tap', onTap);
    input.destroy();
    expect(el.style.touchAction).toBe('pan-y');
    pointer(el, 'pointerdown', 1, 1);
    pointer(el, 'pointerup', 1, 1);
    expect(onTap).not.toHaveBeenCalled();
  });

  it('maps keys to held actions with several sources', () => {
    const seen: ActionInput[] = [];
    input = createInput(surface(), { onAction: (a) => seen.push(a) });
    expect(key(window, 'keydown', 'ArrowLeft').defaultPrevented).toBe(true);
    key(window, 'keydown', 'ArrowLeft', { repeat: true });
    input.press('left', 'pad');
    expect(input.axisX()).toBe(-1);
    key(window, 'keyup', 'ArrowLeft');
    expect(input.held('left')).toBe(true); // the pad still holds it
    input.release('left', 'pad');
    expect(input.held('left')).toBe(false);
    expect(seen.map((a) => a.down)).toEqual([true, false]);
    key(window, 'keydown', 'KeyS');
    expect(input.axisY()).toBe(1);
    window.dispatchEvent(new Event('blur'));
    expect(input.axisY()).toBe(0); // nothing stays stuck after switching windows
  });

  it('leaves typing, shortcuts, focused buttons and handled keys alone', () => {
    const onAction = vi.fn();
    input = createInput(surface(), { onAction });
    document.body.insertAdjacentHTML('beforeend', '<input id="t"><button id="b">Pause</button>');
    const field = document.getElementById('t')!;
    const button = document.getElementById('b')!;
    expect(key(field, 'keydown', 'KeyA').defaultPrevented).toBe(false);
    expect(key(window, 'keydown', 'KeyS', { ctrlKey: true }).defaultPrevented).toBe(false);
    for (const code of ['Enter', 'Space']) expect(key(button, 'keydown', code).defaultPrevented).toBe(false);
    const handled = (e: Event) => e.preventDefault();
    document.body.addEventListener('keydown', handled);
    key(document.body, 'keydown', 'Escape');
    document.body.removeEventListener('keydown', handled);
    expect(onAction).not.toHaveBeenCalled();
    key(button, 'keydown', 'ArrowUp'); // arrows still steer the game
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('disabling releases everything and ignores input', () => {
    const el = surface();
    const onTap = vi.fn();
    input = createInput(el, { onTap });
    key(window, 'keydown', 'Space');
    expect(input.held('a')).toBe(true);
    input.enabled = false;
    expect(input.held('a')).toBe(false);
    pointer(el, 'pointerdown', 1, 1);
    pointer(el, 'pointerup', 1, 1);
    input.press('b');
    expect([onTap.mock.calls.length, input.held('b')]).toEqual([0, false]);
  });

  it('delivers coalesced samples when asked', () => {
    const el = surface();
    const xs: number[] = [];
    input = createInput(el, { coalesced: true, onMove: (e) => xs.push(e.x) });
    pointer(el, 'pointerdown', 0, 0);
    const make = (x: number) => new PointerEvent('pointermove', { pointerId: 1, clientX: x, clientY: 0, bubbles: true });
    const batch = make(9);
    Object.defineProperty(batch, 'getCoalescedEvents', { value: () => [make(3), make(6), make(9)] });
    el.dispatchEvent(batch);
    expect(xs).toEqual([3, 6, 9]);
  });
});
