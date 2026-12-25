// The one Logbook of the running app, and the plain functions other modules call.
import { KIT } from './config';
import { discover } from './discover';
import { createLogbook } from './logbook';
import { appDb, appPorts } from './ports';
import { createRegistry } from './registry';
import type { KeepsakesApi, KeystoneDef, NumberDef, SetDef, StatValue } from './types';
import type { StatStore } from './statStore';

const registry = createRegistry({ strict: import.meta.env.DEV });
let found: Promise<void> | null = null;

export const logbook = createLogbook({
  db: appDb,
  ports: appPorts,
  registry,
  definitions: () => (found ??= discover(registry, (message) => console.warn(`[${KIT}] ${message}`))),
});

/** Register Keystones at run time. Prefer a `keepsakes.ts` with a default export: that is found by itself. */
export function defineKeystones(defs: KeystoneDef[]): void {
  registry.defineKeystones(defs);
}
/** Register one collection at run time. */
export function defineSet(def: SetDef): void {
  registry.defineSet(def);
}
/** Register lines for the Numbers page at run time. */
export function defineNumbers(defs: NumberDef[]): void {
  registry.defineNumbers(defs);
}

/** Add to a named counter: '<module-id>.<slug>'. Counts for me unless `for` says otherwise. */
export const bumpStat: StatStore['bumpStat'] = (name, by, o) => logbook.bumpStat(name, by, o);
/** Remember a personal best; lower values change nothing. */
export const maxStat: StatStore['maxStat'] = (name, value, o) => logbook.maxStat(name, value, o);
/** Tick something off once: the counter is the number of different keys. */
export const markOnce: StatStore['markOnce'] = (name, key, o) => logbook.markOnce(name, key, o);
/** The value in the local cache right now. In a component use `useStat`. */
export const readStat = (name: string): StatValue => logbook.readStat(name);

export const keepsakes: KeepsakesApi = logbook.keepsakes;
