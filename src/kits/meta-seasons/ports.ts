// Every call that leaves the kit goes through one object (11.2). ./wiring.ts connects it to the neighbours;
// setAlmanacPorts puts fakes on top, for tests and the demo page. This file itself depends on the SDK clock only.
import { now } from '@/core/sdk';
import { deviceTimeZone } from './calendar/seasons';
import { PATH_KEY_AMOUNTS } from './content/paths';
import type { AlmanacPorts, DayKey } from './types';

/** The device's own date with the 04:00 rollover. Used only until `@/core/days` is connected. */
function deviceDay(atMs: number): DayKey {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: deviceTimeZone() || undefined, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(atMs - 4 * 3_600_000));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

const base: AlmanacPorts = {
  now,
  localDay: (_memberId, atMs) => deviceDay(atMs ?? now()),
  chart: () => [],
  unlock: () => ({ open: false, rule: { level: 9, day: 18 } }),
  grant: async () => ({ pending: true }), // nothing connected yet: the claim stays unsettled and is repaired later
  preview: (key) => ({ shells: 0, pearls: 0, bondXp: 0, ...PATH_KEY_AMOUNTS[key] }),
};

let wired: Partial<AlmanacPorts> = {};
let overrides: Partial<AlmanacPorts> = {};
let current: AlmanacPorts = base;
const listeners = new Set<() => void>();

function rebuild(): void {
  current = { ...base, ...wired, ...overrides };
  listeners.forEach((fn) => fn());
}

export const ports = (): AlmanacPorts => current;

/** Production wiring; called by ./wiring.ts and, for live values, by the runtime. */
export function wirePorts(p: Partial<AlmanacPorts>): void {
  wired = { ...wired, ...p };
  rebuild();
}

/** Tests, the demo page and the dev handle only: goes on top of the wiring. `{}` keeps what is there. */
export function setAlmanacPorts(p: Partial<AlmanacPorts>): void {
  overrides = { ...overrides, ...p };
  rebuild();
}

/** Drops everything setAlmanacPorts put in place. */
export function resetAlmanacPorts(): void {
  overrides = {};
  rebuild();
}

/** Runs after any port changed, so whoever caches a day or a chart can look again. */
export function onPortsChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
