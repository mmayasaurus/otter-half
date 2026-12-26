// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TodayItem } from '@/core/registry';

const world = vi.hoisted(() => ({ docs: [] as unknown[], draft: undefined as unknown, partner: true, watched: 0 }));
vi.mock('./departure', () => ({ watchDeparture: () => void (world.watched += 1) }));
vi.mock('@/core/sdk', () => ({
  useSession: () => ({ me: { id: 'me' }, partner: world.partner ? { id: 'you' } : null }),
  useCollection: () => ({ docs: world.docs, loading: false }),
  useDoc: () => ({ data: world.draft, loading: false }),
}));

import { useWellToday } from './today';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

async function item(): Promise<TodayItem | null> {
  let got: TodayItem | null = null;
  const Probe = (): null => {
    got = useWellToday();
    return null;
  };
  const root = createRoot(document.createElement('div'));
  await act(async () => root.render(<Probe />));
  await act(async () => {
    await new Promise((done) => setTimeout(done, 20));
  });
  await act(async () => root.unmount());
  return got;
}
const voyage = (n: number, turn: string, status = 'sailing'): unknown => ({ id: `voyage-${n}`, data: { status, turn } });

describe('the line on Home', () => {
  beforeEach(() => Object.assign(world, { docs: [], draft: undefined, partner: true, watched: 0 }));

  it('is there only while it is my turn in the newest voyage', async () => {
    expect(await item()).toBeNull();
    world.docs = [voyage(10, 'me'), voyage(9, 'you')];
    expect(await item()).toMatchObject({ state: 'open', link: '/f/arcade-tidestack/well' });
    world.docs = [voyage(10, 'you'), voyage(9, 'me')];
    expect(await item()).toBeNull();
    world.docs = [voyage(10, 'me', 'arrived')];
    expect(await item()).toBeNull();
    world.docs = [voyage(1, 'me')];
    world.partner = false;
    expect(await item()).toBeNull();
    expect(world.watched).toBe(0);
  });

  it('wakes the watch for a turn that was passed offline', async () => {
    world.docs = [voyage(1, 'me')];
    world.draft = { leaving: true };
    expect(await item()).toMatchObject({ state: 'saved-for-partner' });
    expect(world.watched).toBe(1);
  });
});
