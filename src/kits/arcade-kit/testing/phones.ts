// Boots the kit's stores once per simulated phone, each in its own module graph, over one fake server.
import { vi } from 'vitest';
import { FakePhone, FakeServer, JO, MARA } from './fakeDb';

// The first boot compiles the whole module graph, twice; that can take a while on a busy machine.
vi.setConfig({ testTimeout: 40_000, hookTimeout: 40_000 });

const GAMES = ['arcade-tidestack', 'arcade-urchin-hunt', 'arcade-raftwright'];

async function boot(phone: FakePhone, installed: () => readonly string[]) {
  vi.resetModules();
  vi.doMock('@/core/sdk', () => phone.sdk());
  vi.doMock('@/core/registry', () => ({
    getFeature: (id: string) => (installed().includes(id) ? { id, status: 'ready' } : undefined),
    useFeatures: () => ({ features: [], loading: false }),
  }));
  const [services, kit, challenges, daily, outcomes, runs, sealed, ghosts, drafts, rewards, engine, comfort, quiet] = await Promise.all([
    import('@/core/services'), import('../store/kit'), import('../store/challenges'), import('../store/daily'),
    import('../store/outcomes'), import('../store/runs'), import('../store/sealed'), import('../store/ghosts'),
    import('../store/drafts'), import('../store/rewards'), import('../store/linkEngine'), import('../store/comfort'),
    import('../store/quiet'),
  ]);
  return { phone, services, kit, ...challenges, ...daily, ...outcomes, ...runs, ...sealed, ...ghosts, ...drafts, ...rewards, ...comfort, ...engine, ...quiet };
}

export type Phone = Awaited<ReturnType<typeof boot>>;

export interface World { server: FakeServer; a: Phone; b: Phone; games: string[]; pass(ms: number): Promise<void>; }

/** Mara's phone and Jo's phone, both open and online, at the given time. */
export async function twoPhones(at: string, games: readonly string[] = GAMES): Promise<World> {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(at));
  const server = new FakeServer();
  const list = [...games];
  const a = await boot(new FakePhone(server, MARA, JO), () => list);
  const b = await boot(new FakePhone(server, JO, MARA), () => list);
  a.kit.ensureKit();
  b.kit.ensureKit();
  const pass = async (ms: number): Promise<void> => {
    await vi.advanceTimersByTimeAsync(ms);
  };
  await pass(3000);
  return { server, a, b, games: list, pass };
}

/** One phone whose partner has not joined yet. */
export async function onePhone(at: string): Promise<{ server: FakeServer; a: Phone; pass(ms: number): Promise<void> }> {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(at));
  const server = new FakeServer();
  const a = await boot(new FakePhone(server, MARA, null), () => GAMES);
  a.kit.ensureKit();
  const pass = async (ms: number): Promise<void> => {
    await vi.advanceTimersByTimeAsync(ms);
  };
  await pass(3000);
  return { server, a, pass };
}
