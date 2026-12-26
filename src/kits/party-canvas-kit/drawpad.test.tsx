// @vitest-environment happy-dom
import { act, StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DrawPad } from './DrawPad';
import { DrawingReplay } from './DrawingReplay';
import { DrawingThumb } from './DrawingThumb';
import { emptyDrawing } from './drawing';
import { encodeDrawing } from './codec';
import { fixtureLine, fixtureOtter } from './fixtures';
import type { Drawing, DrawPadHandle, DrawPadProps } from './types';

// Plain computing, no waiting: on a crowded machine it can take longer than the default 5 s.
vi.setConfig({ testTimeout: 30_000 });

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLDivElement;
beforeEach(() => {
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const sheet = (): HTMLElement => host.querySelector<HTMLElement>('[data-canvas-kit="sheet"]')!;
function fire(type: string, x: number, y: number, more: PointerEventInit = {}): void {
  act(() => {
    sheet().dispatchEvent(new PointerEvent(type, { pointerId: 1, bubbles: true, cancelable: true, clientX: x, clientY: y, ...more }));
  });
}
function line(y: number): void {
  fire('pointerdown', 10, y);
  fire('pointermove', 150, y);
  fire('pointerup', 290, y);
}
const button = (name: string): HTMLButtonElement | null => host.querySelector(`button[aria-label="${name}"]`);

let page: Drawing;
let replace: (d: Drawing) => void;
const changes: Drawing[] = [];
function Owner(p: Partial<DrawPadProps> & { start?: Drawing }) {
  const [d, setD] = useState(() => p.start ?? emptyDrawing());
  page = d;
  replace = setD;
  return <DrawPad {...p} value={d} onChange={(next) => { changes.push(next); setD(next); }} />;
}
function show(p: Partial<DrawPadProps> & { start?: Drawing } = {}): void {
  act(() => root.render(<StrictMode><Owner {...p} /></StrictMode>));
  sheet().getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 300 }) as DOMRect;
}

describe('DrawPad', () => {
  beforeEach(() => void (changes.length = 0));

  it('calls onChange per stroke, undo and clear, never per point', () => {
    show();
    line(50);
    line(100);
    expect(changes).toHaveLength(2);
    expect(page.strokes).toHaveLength(2);
    act(() => button('Undo')!.click());
    act(() => button('Clear page')!.click());
    expect(page.strokes).toHaveLength(0);
    act(() => button('Undo')!.click());
    expect(page.strokes).toHaveLength(1);
    expect(changes).toHaveLength(5);
  });

  it('keeps the ink under the finger when the page moves during a line', () => {
    show();
    fire('pointerdown', 10, 150);
    fire('pointermove', 100, 150);
    sheet().getBoundingClientRect = () => ({ left: 0, top: -30, width: 300, height: 300 }) as DOMRect;
    fire('pointermove', 200, 120);
    fire('pointerup', 290, 120);
    expect(page.strokes[0].pts.filter((_, i) => i % 3 === 1)).toEqual(page.strokes[0].pts.filter((_, i) => i % 3 === 1).map(() => 512));
  });

  it('shows the full time bar and says when the clock starts, on the page itself', () => {
    show({ constraints: { maxStrokes: 5, maxMs: 20000, undo: false } });
    expect(host.querySelector('[role="timer"]')!.textContent).toBe('0:20');
    expect(sheet().textContent).toContain('The clock starts with your first line.');
    fire('pointerdown', 10, 50);
    expect(sheet().textContent).toBe('');
    expect(host.querySelector('[role="timer"]')).not.toBeNull();
    fire('pointerup', 290, 50);
    expect(host.querySelector('[data-canvas-kit="limits"]')!.textContent).toContain('4 lines left');
  });

  it('keeps every stroke when two are finished before the owner renders', () => {
    show();
    act(() => {
      for (const y of [40, 80]) {
        for (const [type, x] of [['pointerdown', 10], ['pointermove', 200], ['pointerup', 290]] as const) {
          sheet().dispatchEvent(new PointerEvent(type, { pointerId: 1, bubbles: true, clientX: x, clientY: y }));
        }
      }
    });
    line(120);
    expect(page.strokes).toHaveLength(3);
  });

  it('takes a page from outside, and drops the line in progress with the old one', () => {
    show();
    line(50);
    fire('pointerdown', 10, 90);
    act(() => replace(fixtureLine()));
    fire('pointerup', 250, 90);
    expect(page).toEqual(fixtureLine());
    line(20);
    expect(page.strokes).toHaveLength(2);
    expect(page.strokes[1].t).toBeGreaterThanOrEqual(fixtureLine().ms);
  });

  it('commits the line in progress when it is locked, then ignores touches', () => {
    show();
    fire('pointerdown', 10, 50);
    fire('pointermove', 200, 50);
    show({ readOnly: true });
    expect(page.strokes).toHaveLength(1);
    line(100);
    expect(page.strokes).toHaveLength(1);
    expect(button('Undo')).toBeNull();
  });

  it('ignores a second finger and the right mouse button', () => {
    show();
    fire('pointerdown', 10, 50);
    fire('pointerdown', 10, 200, { pointerId: 2 });
    fire('pointerup', 290, 200, { pointerId: 2 });
    fire('pointerup', 290, 50);
    fire('pointerdown', 10, 90, { pointerType: 'mouse', button: 2 });
    fire('pointerup', 290, 90);
    expect(page.strokes).toHaveLength(1);
  });

  it('offers only the allowed tools, on the toolbar and through the handle', () => {
    const ref: { current: DrawPadHandle | null } = { current: null };
    show({ constraints: { colors: [4, 1], widths: [2], undo: false }, ref });
    expect(['Lagoon', 'Coral', 'Ink', 'Bold line', 'Medium line', 'Undo', 'Clear page'].map((n) => button(n) !== null)).toEqual([
      true, true, false, true, false, false, false,
    ]);
    expect(ref.current!.getTool()).toEqual({ color: 4, width: 2, erase: false });
    act(() => ref.current!.setTool({ color: 0, width: 0, erase: true }));
    expect(ref.current!.getTool()).toEqual({ color: 4, width: 2, erase: true });
    act(() => button('Coral')!.click());
    expect(ref.current!.getTool()).toEqual({ color: 1, width: 2, erase: false });
    line(50);
    act(() => {
      ref.current!.undo();
      ref.current!.clear();
    });
    expect(page.strokes).toHaveLength(1);
  });

  it('shows a blank page and warns once for a value that is not a drawing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    show({ start: { v: 9 } as unknown as Drawing });
    expect(host.textContent).toContain('Doodle here');
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('locks at the time limit even when the timer fires a moment early', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    let time = 50_000;
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => time);
    const limits: string[] = [];
    show({ constraints: { maxMs: 1000 }, onLimit: (l) => limits.push(l) });
    line(40);
    time += 998;
    act(() => void vi.advanceTimersByTime(1010));
    expect(limits).toEqual([]);
    time += 5;
    act(() => void vi.advanceTimersByTime(10));
    expect(limits).toEqual(['time']);
    expect(button('Coral')!.disabled).toBe(true);
    act(() => void vi.advanceTimersByTime(100));
    expect(limits).toEqual(['time']);
    clock.mockRestore();
  });
  it('announces a refused line', () => {
    const onLimit = vi.fn();
    show({ constraints: { maxStrokes: 1 }, onLimit });
    line(50);
    expect(host.querySelector('[role="status"]')!.textContent).toBe('All lines used');
    fire('pointerdown', 10, 90);
    expect(onLimit.mock.calls).toEqual([['strokes']]);
    expect(host.querySelector('[role="status"]')!.textContent).toBe('Your one line is used. Undo to swap one.');
  });
});

describe('DrawingReplay and DrawingThumb', () => {
  it('ends blank pages and pictures without timing after a short rest, once', () => {
    vi.useFakeTimers();
    const onEnd = vi.fn();
    act(() => root.render(<StrictMode><DrawingReplay drawing={emptyDrawing()} alt="Nothing yet" onEnd={onEnd} scrub /></StrictMode>));
    expect(host.textContent).toContain('A blank page');
    expect(host.querySelector('input')).toBeNull();
    act(() => void vi.advanceTimersByTime(399));
    expect(onEnd).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(2000));
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(host.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe('Nothing yet');
  });
  it('waits for a tap without autoPlay', () => {
    const onEnd = vi.fn();
    act(() => root.render(<DrawingReplay drawing={fixtureOtter()} alt="An otter" autoPlay={false} onEnd={onEnd} />));
    expect(host.querySelector('button')!.textContent).toBe('Play');
    expect(onEnd).not.toHaveBeenCalled();
  });
  it('shows thumbs from drawings, text and nonsense', () => {
    act(() => root.render(<>
      <DrawingThumb drawing={fixtureOtter()} size={96} alt="An otter" />
      <DrawingThumb drawing={encodeDrawing(fixtureOtter(0.8))} size={80} />
      <DrawingThumb drawing="not-a-drawing" size={96} alt="Unreadable" />
    </>));
    expect([...host.querySelectorAll('[role="img"]')].map((e) => e.getAttribute('aria-label'))).toEqual(['An otter', 'Unreadable']);
    expect(host.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThan(0);
  });
});
