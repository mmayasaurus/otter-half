// The app's one Almanac: the store over the real documents, and the parts of the API that work outside React.
import { sdkData, type AlmanacData } from './data';
import { createCore, type Core } from './core';
import { onPortsChange, ports } from './ports';
import { rankSeasonal } from './pick';
import { catalogStatusOn } from './paths/tidegifts';
import type { AlmanacEntry, AlmanacNow, DayKey, EventId, SeasonalOpts } from './types';

let core: Core = createCore(sdkData, ports);
onPortsChange(() => core.touch());
const swapListeners = new Set<() => void>();

export const almanacCore = (): Core => core;

/** The demo page only: puts another data source behind every screen and hook. */
export function swapAlmanacData(data: AlmanacData): void {
  core.dispose();
  core = createCore(data, ports);
  swapListeners.forEach((fn) => fn());
}

/** Survives a swap of the data source, unlike core.subscribe. */
export function subscribeAlmanac(cb: () => void): () => void {
  let stop = core.subscribe(cb);
  const swapped = () => {
    stop();
    stop = core.subscribe(cb);
    cb();
  };
  swapListeners.add(swapped);
  return () => {
    stop();
    swapListeners.delete(swapped);
  };
}

/** Sync, store-backed. Before the store has loaded: a correct season, tides and moon from the device guess. */
export function getAlmanac(day?: DayKey): AlmanacNow {
  return core.almanac(day);
}

/** Exact match on `events`; 'moon.low-low' is true for either moon tide. */
export function isActive(event: EventId, day?: DayKey): boolean {
  const now = core.almanac(day);
  return event === 'moon.low-low' ? now.moon !== null : now.events.includes(event);
}

export function almanacBetween(from: DayKey, to: DayKey): AlmanacEntry[] {
  return core.between(from, to);
}

/** Floats what suits the day to the front; never hides anything (4.9). */
export function seasonalPick<T extends { tags?: string[] }>(pool: readonly T[], seed: string, n?: number, opts: SeasonalOpts = {}): T[] {
  const now = core.almanac(opts.day);
  const strong = new Set(now.strongTags);
  const soft = new Set(now.tags.filter((tag) => !strong.has(tag)));
  return rankSeasonal(pool, { strong, soft }, seed, n, opts);
}

/** The Raft owns it: a claim document for the item exists. */
export function hasEarned(itemRef: string): boolean {
  return core.snap().earned.some((e) => e.itemRef === itemRef);
}

/** 'catalog' = the goods kit may sell it; 'gift-only' = the Almanac alone gives it. */
export function catalogStatus(itemRef: string, day?: DayKey): 'gift-only' | 'catalog' | 'not-almanac' {
  const s = core.snap();
  const made = s.people.createdAt === null ? null : ports().localDay(undefined, s.people.createdAt);
  return catalogStatusOn(itemRef, day ?? s.today, made, s.settings.hemisphere);
}
