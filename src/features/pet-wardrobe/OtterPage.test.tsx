// @vitest-environment happy-dom
// The partner's page may admire and never audit: no counts, no gaps, no controls (spec 11.4 and checklist 17).
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OtterProfile } from '@/kits/pet-otter-kit';
import { OtterPage } from './OtterPage';

vi.mock('@/core/sdk', async (original) => ({
  ...(await original<typeof import('@/core/sdk')>()),
  usePartner: () => null,
  now: () => new Date(2026, 5, 1).getTime(),
}));
vi.mock('./bridge', async (original) => ({ ...(await original<typeof import('./bridge')>()), useStones: () => [] }));

const profile: OtterProfile = {
  memberId: 'm-visitor', name: 'Biscuit', pronouns: { subject: 'she', object: 'her', possessive: 'her' },
  bornAt: new Date(2026, 2, 11).getTime(), tideDays: 47, stage: 'pocketer',
  stageAt: { fluff: new Date(2026, 2, 11).getTime(), pocketer: new Date(2026, 4, 2).getTime() },
  traits: { pluck: 20, wonder: 50, tenderness: 70, mischief: 90, stillness: 45 },
  look: { coat: 'kelp', bibSeed: 'm-visitor', muzzle: 'cream', eyes: 'round', whiskers: 'short', cheeks: 'none', worn: {} },
} as unknown as OtterProfile;

let host: HTMLDivElement;
let root: Root;
const show = async (readOnly: boolean): Promise<string> => {
  await act(async () => root.render(<OtterPage profile={profile} readOnly={readOnly} />));
  return host.textContent ?? '';
};

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

describe('OtterPage', () => {
  it('shows my own counts and controls', async () => {
    const text = await show(false);
    expect(text).toContain('Tide days so far: 47');
    expect(text).toMatch(/\d+ tide days? to /);
    expect(host.querySelector('[role="switch"]')).not.toBeNull();
    expect(text).toContain('somewhere along the way');
  });
  it('shows a visitor the story without numbers of days, gaps or controls', async () => {
    const text = await show(true);
    expect(text).toContain('Biscuit');
    expect(text).toContain('Afloat since 11 March');
    expect(text).not.toMatch(/tide days?/i);
    expect(text).not.toMatch(/\b47\b/);
    expect(text).not.toMatch(/\bdays? to\b/i);
    expect(host.querySelector('[role="switch"], [aria-label="Edit name and pronouns"]')).toBeNull();
    expect(text).not.toMatch(/keepstone/i);
  });
});
