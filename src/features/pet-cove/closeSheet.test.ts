import { beforeEach, describe, expect, it, vi } from 'vitest';

const back = vi.hoisted(() => vi.fn());
vi.mock('@/core/nav', async (original) => ({ ...await original<typeof import('@/core/nav')>(), back }));
const { closeSheet, isSheetPath } = await import('./closeSheet');

const at = (pathname: string, state: unknown): void => {
  vi.stubGlobal('window', { location: { pathname }, history: { state } });
};

describe('closeSheet', () => {
  beforeEach(() => back.mockClear());

  it('knows the routes that are sheets', () => {
    for (const p of ['/f/pet-cove/me', '/f/pet-cove/back', '/f/pet-cove/pocket/welcome']) expect(isSheetPath(p)).toBe(true);
    for (const p of ['/f/pet-cove', '/f/pet-cove/map', '/f/pet-cove/first/off', '/f/pet-coven/me']) expect(isSheetPath(p)).toBe(false);
  });
  it('steps off the layer and then off the route, and never off the Float', () => {
    at('/f/pet-cove/partner', { ohDepth: 2, ohOverlay: 1 });
    closeSheet();
    at('/f/pet-cove/partner', { ohDepth: 2 });
    closeSheet();
    at('/f/pet-cove', { ohDepth: 1 });
    closeSheet();
    expect(back).toHaveBeenCalledTimes(2);
  });
  it('counts a double tap as one', () => {
    at('/f/pet-cove/me', { ohDepth: 1, ohOverlay: 1 });
    closeSheet();
    closeSheet();
    expect(back).toHaveBeenCalledTimes(1);
  });
  it('works after a cold deep link, where an entry has no state', () => {
    at('/f/pet-cove/me', null);
    closeSheet();
    at('/f/pet-cove/me', null);
    closeSheet();
    expect(back).toHaveBeenCalledTimes(2);
  });
});
