// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PullEnd } from './PullEnd';
import type { PullEndProps } from './PullEnd';
import type { Ask } from './script';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
let host: HTMLElement;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Date'] });
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const pass = (ms: number): void => { act(() => { vi.advanceTimersByTime(ms); }); };
const show = (p: Partial<PullEndProps> = {}): { onDone: ReturnType<typeof vi.fn>; onPull: ReturnType<typeof vi.fn> } => {
  const [onDone, onPull] = [vi.fn(), vi.fn()];
  act(() => root.render(<PullEnd step={0} total={2} asks={[]} used={[]} clueOf={() => null} partnerName="Tansy" both={false} busy={false} onBar={() => undefined} onDone={onDone} onPull={onPull} {...p} />));
  return { onDone, onPull };
};
const rope = (): HTMLButtonElement => host.querySelector('[data-testid="pull"]')!;
const fire = (type: string): void => {
  const e = new Event(type, { bubbles: true, cancelable: true }) as Event & { button: number; pointerId: number };
  e.button = 0;
  e.pointerId = 1;
  rope().setPointerCapture = () => undefined;
  act(() => { rope().dispatchEvent(e); });
};

describe('one end of the rope', () => {
  it('keeps pulling after one tap, and stops at the next', () => {
    const { onDone, onPull } = show();
    fire('pointerdown');
    pass(100);
    fire('pointerup');
    expect(rope().getAttribute('aria-pressed')).toBe('true');
    pass(1000);
    fire('pointerdown');
    fire('pointerup');
    expect(rope().getAttribute('aria-pressed')).toBe('false');
    expect(onPull.mock.calls.at(-1)).toEqual([false]);
    pass(5000);
    expect(onDone).not.toHaveBeenCalled();
    // the bar stays where it was: two more seconds finish it
    act(() => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', bubbles: true })); });
    pass(2300);
    expect(onDone).toHaveBeenCalledTimes(1);
  });
  it('pulls while held, and twice as fast with both', () => {
    const { onDone } = show({ both: true });
    fire('pointerdown');
    pass(1700);
    expect(onDone).toHaveBeenCalledTimes(1);
    fire('pointerup');
    expect(rope().getAttribute('aria-pressed')).toBe('false');
  });
  it('asks before it pulls, says why not, and never takes the bar away', () => {
    const ask = { prompt: 'Which peg?', options: [{ id: 'x', label: 'Red' }, { id: 'y', label: 'Blue' }], rule: 'right', right: 'y', slip: 'Not that one.' } as unknown as Ask;
    const { onDone } = show({ asks: [ask] });
    const press = (label: string): void => { act(() => { [...host.querySelectorAll('button')].find((b) => b.textContent === label)!.click(); }); };
    expect(rope()).toBeNull();
    press('Red');
    expect(host.querySelector('[role="status"]')?.textContent).toBeTruthy();
    press('Blue');
    expect(rope()).not.toBeNull();
    fire('pointerdown');
    pass(3300);
    expect(onDone).toHaveBeenCalledWith(['y']);
  });
});
