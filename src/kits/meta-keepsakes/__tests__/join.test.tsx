// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useFresh } from '../screens/join';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it('lets each joined pair settle in its own time, also when the next one follows at once', async () => {
  let fresh: string[] = [];
  function Probe({ ids }: { ids: string[] }) {
    fresh = [...useFresh(ids)];
    return null;
  }
  const root = createRoot(document.createElement('div'));
  const show = (...ids: string[]) => act(async () => root.render(<Probe ids={ids} />));
  const pass = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));
  await show('there-before');
  expect(fresh).toEqual([]);
  await show('there-before', 'scallop');
  await pass(1000);
  await show('there-before', 'scallop', 'cockle');
  expect(fresh).toEqual(['scallop', 'cockle']);
  await pass(1600);
  expect(fresh).toEqual(['cockle']);
  await pass(1000);
  expect(fresh).toEqual([]);
  await act(async () => root.unmount());
});
