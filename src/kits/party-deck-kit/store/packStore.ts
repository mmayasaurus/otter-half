// Loaded card data, shared by every hook. A pack's file is imported at most once, and only when asked for.
import type { Card, PackDef } from '../types';

export class DeckLoadError extends Error {
  constructor(message = 'A pack of cards could not be loaded', options?: ErrorOptions) {
    super(message, options);
    this.name = 'DeckLoadError';
  }
}

interface Entry {
  status: 'loading' | 'ready' | 'error';
  cards: Card<unknown>[];
  byId: Map<string, Card<unknown>>;
  promise: Promise<void>;
}

const entries = new WeakMap<PackDef<never>, Entry>();
const listeners = new Set<() => void>();
let version = 0;

function changed(): void {
  version++;
  for (const cb of [...listeners]) cb();
}

const keyOf = <P>(pack: PackDef<P>): PackDef<never> => pack as unknown as PackDef<never>;

/** Starts loading a pack unless it is loaded, loading or has failed. Rejects with DeckLoadError. */
export function loadPack<P>(pack: PackDef<P>): Promise<void> {
  const known = entries.get(keyOf(pack));
  if (known) return known.promise;
  const entry: Entry = { status: 'loading', cards: [], byId: new Map(), promise: Promise.resolve() };
  entries.set(keyOf(pack), entry);
  entry.promise = (async () => {
    try {
      const cards = await pack.load();
      entry.cards = cards;
      entry.byId = new Map(cards.map((c) => [c.id, c]));
      entry.status = 'ready';
    } catch (cause) {
      entry.status = 'error';
      throw new DeckLoadError(`The pack "${pack.id}" could not be loaded`, { cause });
    } finally {
      changed();
    }
  })();
  entry.promise.catch(() => {}); // the status carries the failure; callers that await still see the rejection
  return entry.promise;
}

export function packStatus<P>(pack: PackDef<P>): 'idle' | 'loading' | 'ready' | 'error' {
  return entries.get(keyOf(pack))?.status ?? 'idle';
}

/** The cards of a pack that is already loaded, else an empty list. */
export function packCards<P>(pack: PackDef<P>): Card<P>[] { return (entries.get(keyOf(pack))?.cards ?? []) as Card<P>[]; }
export function packCard<P>(pack: PackDef<P>, id: string): Card<P> | undefined {
  return entries.get(keyOf(pack))?.byId.get(id) as Card<P> | undefined;
}

/** Forget a failed load so that it can be tried again. */
export function forgetFailed<P>(pack: PackDef<P>): void {
  if (packStatus(pack) !== 'error') return;
  entries.delete(keyOf(pack));
  changed();
}

export const packsVersion = (): number => version;
export function subscribePacks(cb: () => void): () => void {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}
