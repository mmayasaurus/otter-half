// @vitest-environment happy-dom
// A creator that cannot be fetched stays the Coat tab's own problem, and is fetched ahead of time when it can be.
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OtterProfile } from '@/kits/pet-otter-kit';
import { CoatTab, CreatorAhead } from './CoatTab';
import { WORDS } from './content';

let online = true;
let creator: () => null | React.ReactNode = () => <input aria-label="Name" />;
let shown = 0;
vi.mock('@/core/sdk', async (original) => ({
  ...(await original<typeof import('@/core/sdk')>()), useConnection: () => ({ online, syncing: false, pendingWrites: 0 }),
}));
vi.mock('@/kits/pet-otter-kit', async (original) => ({
  ...(await original<typeof import('@/kits/pet-otter-kit')>()),
  OtterCreator: () => {
    shown++;
    return creator();
  },
}));

const profile = {
  memberId: 'm-me', name: 'Kombu', pronouns: { subject: 'they', object: 'them', possessive: 'their', plural: true }, stage: 'fluff',
  look: { coat: 'kelp', bibSeed: 'm-me', muzzle: 'cream', eyes: 'round', whiskers: 'short', cheeks: 'none', worn: {} },
} as unknown as OtterProfile;

let host: HTMLDivElement;
let root: Root;
const render = (node: React.ReactNode): Promise<void> => act(async () => root.render(node));

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  online = true;
  shown = 0;
  creator = () => <input aria-label="Name" />;
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the Coat tab', () => {
  it('says so itself when the creator cannot be fetched, and offers another try only online', async () => {
    creator = () => {
      throw new TypeError('Failed to fetch dynamically imported module: /assets/x.js');
    };
    online = false;
    await render(<CoatTab profile={profile} focusName={false} />);
    expect(host.textContent).toContain(WORDS.creatorMissing);
    expect(host.querySelector('button')).toBeNull();
    online = true;
    await render(<CoatTab profile={{ ...profile }} focusName={false} />);
    expect(host.querySelector('button')?.textContent).toContain('Try again');
  });
  it('lets any other error through', async () => {
    creator = () => {
      throw new Error('a real mistake');
    };
    await expect(render(<CoatTab profile={profile} focusName={false} />)).rejects.toThrow('a real mistake');
    root = createRoot(host);
  });
  it('is fetched once, hidden, when the pool has settled and there is a connection', async () => {
    online = false;
    await render(<CreatorAhead profile={profile} />);
    await act(async () => vi.advanceTimersByTimeAsync(5000));
    expect(shown).toBe(0);
    online = true;
    await render(<CreatorAhead profile={{ ...profile }} />);
    await act(async () => vi.advanceTimersByTimeAsync(1300));
    expect(shown).toBeGreaterThan(0);
    await act(async () => vi.advanceTimersByTimeAsync(50));
    expect(host.innerHTML).toBe('');
  });
});
