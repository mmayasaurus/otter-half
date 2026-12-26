// Runs the kit (and the platform's real rewards service) as one phone of a fake Raft. Vitest only.
import { vi } from 'vitest';
import type { FakePhone } from './fakeDocs';

/** Start the app on a phone. Starting it again is a restart: new modules, same documents. */
export async function boot(phone: FakePhone) {
  phone.forgetListeners();
  vi.resetModules();
  vi.doMock('@/core/sdk', () => phone.sdk);
  const engine = await import('../engine');
  const spending = await import('../spend');
  const workers = await import('../workers');
  const store = await import('../store');
  const ports = await import('../ports');
  const bus = await import('../bus');
  const services = await import('@/core/services');
  store.reportOnline(phone.isOnline());
  return {
    phone, engine, spending, workers, store, ports, bus, services,
    rewards: engine.rewards,
    offline(): void {
      phone.goOffline();
      store.reportOnline(false);
    },
    /** Back on the Raft: the jobs the host runs then, except the starter Shells (they would blur every sum). */
    async online(): Promise<void> {
      phone.goOnline();
      store.reportOnline(true);
      for (const job of ['settle', 'repair', 'levels', 'unlocks', 'feed'] as const) await workers.run(job);
    },
    purse: () => store.purse(),
  };
}
export type App = Awaited<ReturnType<typeof boot>>;
