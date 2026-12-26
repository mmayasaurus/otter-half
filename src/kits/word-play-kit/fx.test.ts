import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { traceNote, wordFx } from './fx';

const vibrate = vi.fn(() => true);

beforeEach(() => vibrate.mockClear());
afterEach(() => vi.unstubAllGlobals());

const phone = (touched: boolean | null) =>
  vi.stubGlobal('navigator', { vibrate, ...(touched === null ? {} : { userActivation: { hasBeenActive: touched } }) });

it('does not try to vibrate on a page nobody has touched', () => {
  phone(false);
  wordFx.vouched();
  wordFx.reveal('anchored', 0);
  expect(vibrate).not.toHaveBeenCalled();
});

it('vibrates once touched, and where the browser cannot tell', () => {
  phone(true);
  wordFx.key();
  phone(null);
  wordFx.key();
  expect(vibrate).toHaveBeenCalledTimes(2);
});

it('climbs a five-note scale and stops at the tenth stone', () => {
  expect([0, 4, 5, 9, 30].map(traceNote)).toEqual([392, 659, 784, 1318, 1318]);
});
