// Changes: every one waits for the server, one at a time, and says what happened.
import { useCallback, useRef, useState } from 'react';
import { link } from '@/core/nav';
import { db } from '@/core/sdk';
import { toast } from '@/core/ui';
import { rpg, RpgError, rpgErrorLine, rpgMoments } from '@/kits/rpg-save';
import { COPY, say } from './copy';
import { DELIVERIES, finishDelivery, giveMaterials } from './logic/delivery';
import type { DeliveryDeps, DeliveryDoc, DeliveryResult } from './logic/delivery';

export function explain(err: unknown): void {
  if (err instanceof RpgError) {
    toast(rpgErrorLine(err.reason), { tone: err.reason === 'offline' ? 'warn' : 'neutral', key: 'rpg-gear.error' });
    return;
  }
  if (import.meta.env.DEV) console.warn('[rpg-gear]', err);
  toast(COPY.slipped, { tone: 'warn', key: 'rpg-gear.error' });
}

export interface Changes {
  /** Which button is working, or null. */
  busy: string | null;
  /** Runs one change and answers with what it gave, or undefined when it was refused (and has been explained). */
  run<T>(name: string, work: () => Promise<T>): Promise<T | undefined>;
}
export function useChanges(): Changes {
  const [busy, setBusy] = useState<string | null>(null);
  const working = useRef(false);
  const run = useCallback(async <T,>(name: string, work: () => Promise<T>): Promise<T | undefined> => {
    if (working.current) return undefined;
    working.current = true;
    setBusy(name);
    try {
      return await work();
    } catch (err) {
      explain(err);
      return undefined;
    } finally {
      working.current = false;
      setBusy(null);
    }
  }, []);
  return { busy, run };
}

let tried = false;
/** The first unwrap, wear, gift or craft ever. The economy pays it once; asking again is harmless. */
export function firstTry(): void {
  if (tried) return;
  tried = true;
  rpgMoments.firstTry('rpg-gear').catch(() => { tried = false; });
}

// ---- giving materials

const deps = (line: (d: DeliveryDoc) => string): DeliveryDeps => ({
  put: (d) => db.set(DELIVERIES, d.id, d),
  markSent: (id) => db.merge(DELIVERIES, id, { state: 'sent' }),
  drop: (id) => db.del(DELIVERIES, id),
  spend: (cost, key) => rpg.spendMaterials(cost, key),
  grant: (bundle, key, o) => rpg.grant(bundle, key, o),
  tell: (d) => rpgMoments.tell('gift', { link: link('rpg-gear', '/stores'), line: line(d) }),
});

/** Deliveries on their way from this phone right now: a resume never runs one of them a second time. */
const running = new Set<string>();
async function once(id: string, work: () => Promise<DeliveryResult>): Promise<DeliveryResult | undefined> {
  if (running.has(id)) return undefined;
  running.add(id);
  try { return await work(); } finally { running.delete(id); }
}
const lineOf = (hero: string, material: (id: string) => string) => (d: DeliveryDoc): string =>
  say(COPY.tell, { hero, n: d.n, material: material(d.materialId) });

export const deliver = (d: DeliveryDoc, hero: string, material: (id: string) => string): Promise<DeliveryResult | undefined> =>
  once(d.id, () => giveMaterials(d, deps(lineOf(hero, material))));
export const resumeDelivery = (d: DeliveryDoc, hero: string, material: (id: string) => string): Promise<DeliveryResult | undefined> =>
  once(d.id, () => finishDelivery(d, deps(lineOf(hero, material))));
