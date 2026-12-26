// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTO_SEAL_MS } from '../config';
import { useAutoSeal } from './useAutoSeal';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
const seal = vi.fn();
function Hold(p: { answer?: string; on?: boolean }) {
  return <i>{useAutoSeal(p.answer, p.on ?? true, () => seal(p.answer)) ? 'holding' : 'idle'}</i>;
}
const show = (answer?: string, on = true) => act(async () => { root.render(<Hold answer={answer} on={on} />); });
const wait = (ms: number) => act(async () => { vi.advanceTimersByTime(ms); });

beforeEach(() => { vi.useFakeTimers(); seal.mockClear(); root = createRoot(document.body.appendChild(document.createElement('div'))); });
afterEach(async () => { await act(async () => { root.unmount(); }); document.body.innerHTML = ''; vi.useRealTimers(); });

describe('the 700 ms hold', () => {
  it('seals a finished answer once, after the hold', async () => {
    await show(undefined);
    expect(document.body.textContent).toBe('idle');
    await show('ada:');
    expect(document.body.textContent).toBe('holding');
    await wait(AUTO_SEAL_MS - 1);
    expect(seal).not.toHaveBeenCalled();
    await wait(1);
    await wait(AUTO_SEAL_MS * 3);
    expect(seal.mock.calls).toEqual([['ada:']]);
  });
  it('starts again when the pick changes, and seals the new one', async () => {
    await show('ada:');
    await wait(500);
    await show('bo:');
    await wait(500);
    expect(seal).not.toHaveBeenCalled();
    await wait(200);
    expect(seal.mock.calls).toEqual([['bo:']]);
  });
  it('never seals by itself with "Confirm before sealing" on, or after leaving the card', async () => {
    await show('ada:', false);
    expect(document.body.textContent).toBe('idle');
    await wait(5000);
    await show('ada:', true);
    await show(undefined);
    await wait(5000);
    expect(seal).not.toHaveBeenCalled();
  });
});
