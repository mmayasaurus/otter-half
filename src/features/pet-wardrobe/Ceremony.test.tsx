// @vitest-environment happy-dom
// The ceremony's pace (spec 3.7), and an otter of any size standing inside its scene.
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Member } from '@/core/sdk';
import { STAGES } from '@/kits/pet-otter-kit';
import type { OtterProfile } from '@/kits/pet-otter-kit';
import { ceremonyLine } from './about';
import { Ceremony } from './Ceremony';
import { fitSize, footOf } from './PoolScene';

let still = false;
vi.mock('@/core/fx', async (original) => ({
  ...(await original<typeof import('@/core/fx')>()), useReducedMotion: () => still, celebrate: () => undefined,
}));
vi.mock('./bridge', async (original) => ({ ...(await original<typeof import('./bridge')>()), useQuietCalls: () => true }));

const profile = {
  memberId: 'm-star', name: 'Kombu', pronouns: { subject: 'they', object: 'them', possessive: 'their', plural: true },
  bornAt: 0, tideDays: 60, stage: 'forager', traits: { pluck: 50, wonder: 50, tenderness: 50, mischief: 50, stillness: 50 },
  look: { coat: 'kelp', bibSeed: 'm-star', muzzle: 'cream', eyes: 'round', whiskers: 'short', cheeks: 'none', worn: {} },
} as unknown as OtterProfile;
const partner = { id: 'm-other', name: 'Blake' } as unknown as Member;

let host: HTMLDivElement;
let root: Root;
const show = (mine = true, live = true, stage: OtterProfile['stage'] = 'forager'): Promise<void> => act(async () =>
  root.render(<Ceremony profile={profile} stage={stage} mine={mine} live={live} human="Avery" partner={partner} onDone={() => undefined} />));
const pass = (ms: number): Promise<void> => act(async () => {
  await vi.advanceTimersByTimeAsync(ms);
});
const button = (name: string): HTMLButtonElement | undefined => [...host.querySelectorAll('button')].find((b) => b.textContent?.trim() === name);
const tap = (name: string): Promise<void> => act(async () => button(name)?.click());
const line = (field: Parameters<typeof ceremonyLine>[1], stage: OtterProfile['stage'] = 'forager'): string => ceremonyLine(stage, field, profile, 'Avery');

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  still = false;
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe('Ceremony', () => {
  it('moves through the first two beats by itself and then waits', async () => {
    await show();
    expect(host.textContent).toContain(line('before'));
    await pass(4100);
    expect(host.textContent).toContain(line('turn'));
    await pass(4100);
    expect(host.textContent).toContain(line('newTitle'));
    await pass(20_000);
    expect(host.textContent).toContain(line('newTitle'));
  });
  it('a tap that lands just after the story moved by itself skips nothing', async () => {
    await show();
    await pass(4000);
    await tap('Next');
    expect(host.textContent).toContain(line('turn'));
    await pass(600);
    await tap('Next');
    expect(host.textContent).toContain(line('newTitle'));
  });
  it('waits for every tap under reduced motion', async () => {
    still = true;
    await show();
    await pass(20_000);
    expect(host.textContent).toContain(line('before'));
    for (const next of ['turn', 'newTitle', 'close'] as const) {
      await tap('Next');
      expect(host.textContent).toContain(line(next));
    }
    expect(button('Skip')).toBeUndefined();
  });
  it('invites only from my own first showing', async () => {
    still = true;
    for (const [mine, live, offered] of [[true, true, true], [true, false, false], [false, true, false]] as const) {
      await show(mine, live);
      for (let i = 0; i < 3; i++) await tap('Next');
      expect(Boolean(button('Invite Blake to see'))).toBe(offered);
      expect(host.textContent).toContain(line(mine ? 'close' : 'closePartner'));
      await act(async () => root.render(null));
    }
  });
  it('starts a Fluff at the second beat', async () => {
    await show(true, false, 'fluff');
    expect(host.textContent).toContain(line('turn', 'fluff'));
  });
});

describe('the otter in its scene', () => {
  /** The kit's rig grows around the point (120, 150) of a 240 box; a tall hat ends 133 units above it. */
  const hatTop = (scale: number, size: number, foot: number, shore: number): number => shore + 6 - foot * size + ((150 - 133 * scale) / 240) * size;
  const SCALE = [0.72, 0.82, 0.9, 0.96, 1, 1];
  it.each([[236, 200], [200, 160], [180, 140], [188, 150]])('keeps every stage and its hat inside a scene %i px high', (height, wanted) => {
    const shore = height * 0.62;
    let drawn = 0;
    STAGES.forEach((s, i) => {
      const size = fitSize(wanted, shore - 2, s.id);
      expect(size).toBeLessThanOrEqual(wanted);
      expect(hatTop(SCALE[i] ?? 1, size, footOf('sit', s.id), shore)).toBeGreaterThanOrEqual(2);
      const grown = size * (SCALE[i] ?? 1);
      expect(grown).toBeGreaterThanOrEqual(drawn - 1.5);
      drawn = grown;
    });
  });
});
