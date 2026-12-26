// "Refresh" on the update screen: fetch the newest build, let it take over, start it.

/** However the handover goes, the page starts again after this long. */
export const HANDOVER_MS = 4000;

type Registration = Pick<ServiceWorkerRegistration, 'update' | 'installing' | 'waiting'>;
interface Container extends Pick<EventTarget, 'addEventListener' | 'removeEventListener'> {
  getRegistration(): Promise<Registration | undefined>;
}

/** The new version once it is ready to take over; null when there is none, or it did not install. */
function ready(registration: Registration): Promise<ServiceWorker | null> {
  const { installing, waiting } = registration;
  if (waiting || !installing) return Promise.resolve(waiting);
  return new Promise((resolve) => {
    installing.addEventListener('statechange', () => {
      if (installing.state !== 'installing') resolve(installing.state === 'installed' ? installing : null);
    });
  });
}

/** Resolves when the new version is in charge, or when there is nothing to wait for. */
async function handOver(workers: Container): Promise<void> {
  const registration = await workers.getRegistration();
  if (!registration) return;
  await registration.update();
  const next = await ready(registration);
  if (!next) return;
  await new Promise<void>((resolve) => {
    const done = (): void => { workers.removeEventListener('controllerchange', done); resolve(); };
    workers.addEventListener('controllerchange', done);
    next.postMessage({ type: 'skip-waiting' });
  });
}

export async function refresh(
  workers: Container | undefined = navigator.serviceWorker, reload: () => void = () => window.location.reload(),
): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const patience = new Promise<void>((resolve) => { timer = setTimeout(resolve, HANDOVER_MS); });
  try {
    if (workers) await Promise.race([handOver(workers), patience]);
  } catch (err) {
    console.warn('[rpg-save] could not ask for the new version, starting again anyway', err);
  }
  clearTimeout(timer);
  reload();
}
