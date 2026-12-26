import { beforeEach, describe, expect, it, vi } from 'vitest';

const services = vi.hoisted(() => {
  const listeners = new Set<(event: { key?: string }) => void>();
  return {
    listeners,
    grant: vi.fn(),
    post: vi.fn(async (_line: { key: string; text: string }) => undefined),
    onGranted: (fn: (event: { key?: string }) => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
  };
});
vi.mock('@/core/services', () => ({
  rewards: { grant: services.grant, onGranted: services.onGranted }, activity: { post: services.post },
}));
vi.mock('@/core/sdk', () => ({ usePartner: () => null }));

import { payMilestone } from './useMilestones';

const KEY = 'arcade-daily-dip:shore:25';
const lands = (key: string): void => services.listeners.forEach((fn) => fn({ key }));

beforeEach(() => {
  services.listeners.clear();
  services.grant.mockReset();
  services.post.mockClear();
});

describe('a shoreline milestone', () => {
  it('is told once it has been paid', async () => {
    services.grant.mockResolvedValue({ duplicate: false, queued: false });
    await payMilestone(25);
    expect(services.grant).toHaveBeenCalledWith(expect.objectContaining({ key: KEY, pearls: 1 }));
    expect(services.post).toHaveBeenCalledWith(expect.objectContaining({ key: KEY, text: 'have dipped together on 25 days' }));
  });
  it('is not told again when it was paid before', async () => {
    services.grant.mockResolvedValue({ duplicate: true, queued: false });
    await payMilestone(25);
    expect(services.post).not.toHaveBeenCalled();
  });
  it('waits for the grant to land when there is no connection, and stays quiet if it never does', async () => {
    services.grant.mockResolvedValue({ duplicate: false, queued: true });
    await payMilestone(25);
    lands('something:else');
    expect(services.post).not.toHaveBeenCalled();
    lands(KEY);
    lands(KEY);
    expect(services.post).toHaveBeenCalledTimes(1);
  });
});
