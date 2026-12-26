// Runs one hook in a real React root and keeps its latest value.
import { act } from 'react';
import { createRoot } from 'react-dom/client';

export async function renderHookOnce<T>(useIt: () => T): Promise<{ now(): T; done(): Promise<void> }> {
  const latest: { value?: T } = {};
  function Probe(): null {
    latest.value = useIt();
    return null;
  }
  const root = createRoot(document.createElement('div'));
  await act(async () => root.render(<Probe />));
  return { now: () => latest.value as T, done: () => act(async () => root.unmount()) };
}
