// @vitest-environment happy-dom
import { act, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useWakeAt } from './platform';

const clock = vi.hoisted(() => ({ t: 1000 }));
vi.mock('@/core/sdk', () => ({ now: () => clock.t, db: {}, session: {}, useConnection: () => ({}) }));
vi.setConfig({ testTimeout: 60_000 });
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const OPENS = 7000;
function Probe({ n }: { n: number }) {
  const tick = useWakeAt(clock.t < OPENS ? OPENS : undefined);
  const open = useMemo(() => clock.t >= OPENS, [tick]);
  return <p>{n}{open ? 'open' : 'sealed'}</p>;
}
beforeEach(() => { vi.useFakeTimers(); clock.t = 1000; });
afterEach(() => { vi.useRealTimers(); });

function mount() {
  const host = document.createElement('div');
  const root = createRoot(host);
  const draw = (n: number): void => act(() => root.render(<Probe n={n} />));
  draw(1);
  return { text: () => host.textContent, draw, end: () => act(() => root.unmount()) };
}

it('opens by itself when the moment comes', () => {
  const p = mount();
  expect(p.text()).toBe('1sealed');
  clock.t = OPENS + 20;
  act(() => { vi.advanceTimersByTime(6020); });
  expect(p.text()).toBe('1open');
  p.end();
});
it('opens when something else re-renders after the moment but before the timer (a busy phone)', () => {
  const p = mount();
  clock.t = OPENS + 5;
  p.draw(2);
  expect(p.text()).toBe('2open');
  p.end();
});
it('looks again when the timer was early by the server clock', () => {
  const p = mount();
  clock.t = OPENS - 10;
  act(() => { vi.advanceTimersByTime(6020); });
  expect(p.text()).toBe('1sealed');
  clock.t = OPENS + 20;
  act(() => { vi.advanceTimersByTime(30); });
  expect(p.text()).toBe('1open');
  p.end();
});
