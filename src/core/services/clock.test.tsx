// @vitest-environment happy-dom
// useToday(): right at midnight and after a wake, without looking the date up on every render.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

const clock = vi.hoisted(() => ({ at: 0 }));
vi.mock('@/core/sdk', () => ({ now: () => clock.at }));

import { day, useToday } from './clock';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
const seen: string[] = [];
function Probe({ n }: { n: number }): null {
  seen.push(`${n}:${useToday()}`);
  return null;
}
const render = (n: number) => act(async () => root?.render(<Probe n={n} />));

afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  seen.length = 0;
});

describe('useToday', () => {
  it('renders again and again without asking for the zone, and still turns with the day', async () => {
    clock.at = new Date(2026, 2, 10, 23, 58, 30).getTime();
    root = createRoot(document.createElement('div'));
    await render(0);
    expect(seen.at(-1)).toBe('0:2026-03-10');

    const zone = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions');
    for (let n = 1; n <= 50; n++) await render(n);
    expect(zone).not.toHaveBeenCalled();
    zone.mockRestore();

    clock.at = day.endOf('2026-03-10') - 1; // held for a minute, but never past the end of the day
    await render(51);
    expect(seen.at(-1)).toBe('51:2026-03-10');
    clock.at += 1;
    await render(52);
    expect(seen.at(-1)).toBe('52:2026-03-11');
    clock.at -= 60_000; // the server's clock put ours right
    await render(53);
    expect(seen.at(-1)).toBe('53:2026-03-10');
  });

  it('looks again when the app comes back to the foreground', async () => {
    clock.at = new Date(2026, 5, 1, 12, 0, 0).getTime();
    root = createRoot(document.createElement('div'));
    await render(0);
    clock.at = new Date(2026, 5, 2, 9, 0, 0).getTime();
    await act(async () => void window.dispatchEvent(new Event('focus')));
    expect(seen.at(-1)).toBe('0:2026-06-02');
  });
});
