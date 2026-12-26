// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BuoyLine } from './BuoyLine';
import type { BuoyLineProps } from './BuoyLine';

const WHO = { name: 'Avery', color: '#8866aa' };
let host: HTMLDivElement;
let root: Root;
const show = (p: Partial<BuoyLineProps>): void => act(() => root.render(<BuoyLine left="Fine in pyjamas" right="Worth dressing up for" {...p} />));
const find = (sel: string): HTMLElement | null => host.querySelector<HTMLElement>(sel);
const press = (key: string): void => act(() => { find('[role="slider"]')!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); });

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllGlobals(); });

describe('BuoyLine', () => {
  it('names both ends, and draws no buoy unless it is given one', () => {
    show({ marker: 40, who: WHO, onMarker: () => {} });
    expect(host.textContent).toContain('Fine in pyjamas');
    expect(host.textContent).toContain('Worth dressing up for');
    expect(find('[data-testid="buoy"]')).toBeNull();
    expect(host.innerHTML).not.toMatch(/buoy is at/i);
  });
  it('is a slider that says where it stands and which end is nearer', () => {
    show({ marker: 40, who: WHO, onMarker: () => {} });
    const slider = find('[role="slider"]')!;
    expect([slider.getAttribute('aria-valuemin'), slider.getAttribute('aria-valuenow'), slider.getAttribute('aria-valuemax')]).toEqual(['0', '40', '100']);
    expect(slider.getAttribute('aria-valuetext')).toBe('40 of 100, nearer Fine in pyjamas');
  });
  it('moves by keys, in whole steps, and stops at the ends', () => {
    const moved: number[] = [];
    show({ marker: 98, who: WHO, onMarker: (n) => moved.push(n) });
    for (const key of ['ArrowLeft', 'ArrowRight', 'PageUp', 'Home', 'x']) press(key);
    expect(moved).toEqual([97, 99, 100, 0]);
  });
  it('shows the rings with their points in print, and tells the whole picture in words', () => {
    show({ target: 50, showRings: true, marker: 62, who: WHO });
    expect([...host.querySelectorAll('.sw-digit')].map((e) => e.textContent).sort()).toEqual(['2', '2', '3', '3', '4']);
    expect(find('[role="img"]')!.getAttribute('aria-label')).toContain('The buoy is at 50 of 100, around the middle.');
    expect(find('[data-testid="marker"]')!.dataset.pos).toBe('62');
  });
  it('leaves the ends out when it is compact', () => {
    show({ target: 50, compact: true });
    expect(find('[data-end]')).toBeNull();
  });
});
