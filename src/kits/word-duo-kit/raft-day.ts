// The Raft day (spec 4.1): one day key for both partners, pinned to one time zone stored in the Raft itself.
// It starts at 04:00 there. Travelling never changes it; only an explicit tap in <DuoSettings/> does.
import { useCallback, useEffect, useMemo } from 'react';
import { ConflictError, OfflineError, useConnection, useDoc, useSession } from '@/core/sdk';
import { CLOSE_GRACE_MS, ROLLOVER_HOUR } from './config';
import { fnv1a32 } from './hash';
import { useClockAt } from './hooks';
import { realIO, type DuoIO } from './io';
import { createDay, deviceZone, type DayApi } from './platform';
import { DuoError, type DayKey, type RaftDay, type RaftDayConfig } from './types';
import { isRecord, warnDev } from './validate';

export const CONFIG_COLL = 'word-duo-kit.config';
export const CONFIG_ID = 'day';

export interface RaftDayDoc {
  v: 1;
  zone: string;
  offsetMin: number;
  rolloverHour: 4;
  floorKey?: DayKey;
}

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

// ---- pure day maths ---------------------------------------------------------------------------------------------

const zones = new Map<string, DayApi | null>();

/** The platform's day helpers for a zone; null when this device does not know the zone. */
function dayApi(zone: string): DayApi | null {
  let api = zones.get(zone);
  if (api === undefined) {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: zone });
      api = createDay({ now: () => 0, zone });
    } catch {
      api = null;
    }
    zones.set(zone, api);
  }
  return api;
}

export function isKnownZone(zone: string): boolean {
  return zone !== '' && dayApi(zone) !== null;
}

const utcDate = (ms: number): DayKey => new Date(ms).toISOString().slice(0, 10);

function dateAt(ms: number, cfg: RaftDayConfig): DayKey {
  const api = dayApi(cfg.zone);
  return api ? api.key(ms) : utcDate(ms + cfg.offsetMin * 60_000);
}

export function addDays(dayKey: DayKey, n: number): DayKey {
  return utcDate(Date.parse(`${dayKey}T00:00:00Z`) + n * DAY_MS);
}

// Finding a midnight takes several Intl calls and the hook asks on every render, so the last few are kept.
const midnights = new Map<string, number>();

function midnightAt(api: DayApi, zone: string, dayKey: DayKey): number {
  const id = `${zone}|${dayKey}`;
  let ms = midnights.get(id);
  if (ms === undefined) {
    if (midnights.size > 60) midnights.clear();
    ms = api.startOf(dayKey);
    midnights.set(id, ms);
  }
  return ms;
}

/** The instant a Raft day begins. The rollover hours are absolute, so clock-change days read an hour off. */
export function dayStartAt(dayKey: DayKey, cfg: RaftDayConfig): number {
  const midnightUtc = /^\d{4}-\d{2}-\d{2}$/.test(dayKey) ? Date.parse(`${dayKey}T00:00:00Z`) : NaN;
  if (Number.isNaN(midnightUtc)) throw new DuoError('invalid', `"${dayKey}" is not a day key`);
  const api = dayApi(cfg.zone);
  const midnight = api ? midnightAt(api, cfg.zone, dayKey) : midnightUtc - cfg.offsetMin * 60_000;
  return midnight + cfg.rolloverHour * HOUR_MS;
}

export function dayKeyAt(ms: number, cfg: RaftDayConfig): DayKey {
  const date = dateAt(ms, cfg);
  const key = ms >= dayStartAt(date, cfg) ? date : addDays(date, -1);
  return cfg.floorKey && cfg.floorKey > key ? cfg.floorKey : key;
}

/**
 * The Raft day a past moment belonged to. The floor key holds back only the day it was set on, so older days are
 * looked up without it; a moment on the current day always gets the key everything else shows for today.
 */
export function pastDayKey(at: number, nowMs: number, cfg: RaftDayConfig): DayKey {
  const today = dayKeyAt(nowMs, cfg);
  if (!Number.isFinite(at) || at >= nowMs) return today;
  const plain: RaftDayConfig = { ...cfg, floorKey: undefined };
  const key = dayKeyAt(at, plain);
  return key === dayKeyAt(nowMs, plain) || key > today ? today : key;
}

/** Whether moving the Raft clock to `zone` now would end the current day on the spot. */
export function zoneEndsDay(zone: string, nowMs: number, cfg: RaftDayConfig): boolean {
  return dayKeyAt(nowMs, configFor(zone, nowMs)) > dayKeyAt(nowMs, cfg);
}

/** Minutes `zone` is ahead of UTC at an instant. */
export function offsetMinutes(zone: string, ms: number): number {
  if (!isKnownZone(zone)) return 0;
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  }).formatToParts(new Date(ms));
  const get = (type: string): number => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const wall = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'));
  // Both sides in whole minutes: the wall clock above has no seconds.
  return Math.round(wall / 60_000) - Math.floor(ms / 60_000);
}

export function configFor(zone: string, ms: number): RaftDayConfig {
  return { zone, offsetMin: offsetMinutes(zone, ms), rolloverHour: ROLLOVER_HOUR };
}

export function seedFor(spaceId: string, moduleId: string, kind: string, key: string): number {
  return fnv1a32(`${moduleId}|${kind}|${key}|${spaceId}`);
}

// ---- the config document ----------------------------------------------------------------------------------------

function parseConfig(data: unknown): RaftDayConfig | null {
  if (!isRecord(data) || typeof data.zone !== 'string') return null;
  return {
    zone: data.zone,
    offsetMin: typeof data.offsetMin === 'number' ? data.offsetMin : 0,
    rolloverHour: typeof data.rolloverHour === 'number' ? data.rolloverHour : ROLLOVER_HOUR,
    floorKey: typeof data.floorKey === 'string' ? data.floorKey : undefined,
  };
}

/** The stored config, or null while it is unknown or still only this phone's unconfirmed proposal (rev 0). */
export function storedConfig(io: DuoIO): RaftDayConfig | null {
  const doc = io.db.get<RaftDayDoc>(CONFIG_COLL, CONFIG_ID);
  return doc && doc.rev > 0 ? parseConfig(doc.data) : null;
}

export function currentConfig(io: DuoIO, device = deviceZone()): RaftDayConfig {
  return storedConfig(io) ?? configFor(device, io.now());
}

/** Create the config from this device's zone unless the Raft already has one. Rejects with OfflineError. */
export async function ensureConfigCore(io: DuoIO, device = deviceZone()): Promise<void> {
  await io.db.load(CONFIG_COLL);
  if (storedConfig(io)) return;
  const cfg = configFor(isKnownZone(device) ? device : 'UTC', io.now());
  const doc: RaftDayDoc = { v: 1, zone: cfg.zone, offsetMin: cfg.offsetMin, rolloverHour: ROLLOVER_HOUR };
  try {
    await io.db.set(CONFIG_COLL, CONFIG_ID, doc, { ifRev: 0 });
  } catch (err) {
    if (!(err instanceof ConflictError)) throw err; // the partner's phone was first: theirs is in the cache now
  }
}

export async function setZoneCore(io: DuoIO, zone: string): Promise<void> {
  if (!isKnownZone(zone)) throw new DuoError('invalid', `This phone does not know the time zone "${zone}"`);
  await io.db.update<RaftDayDoc>(CONFIG_COLL, CONFIG_ID, (cur) => {
    const at = io.now();
    const old = parseConfig(cur) ?? configFor(zone, at);
    if (cur && old.zone === zone) return cur;
    return { v: 1, zone, offsetMin: offsetMinutes(zone, at), rolloverHour: ROLLOVER_HOUR, floorKey: dayKeyAt(at, old) };
  });
}

// ---- public functions -------------------------------------------------------------------------------------------

/** Calls outside React may come first: start reading the config so that the next call knows the Raft zone. */
function primed(): DuoIO {
  const io = realIO();
  if (io.db.isLoading(CONFIG_COLL)) void io.db.load(CONFIG_COLL).catch(() => undefined);
  return io;
}

export function raftDayKey(atServerMs?: number): DayKey {
  const io = primed();
  return dayKeyAt(atServerMs ?? io.now(), currentConfig(io));
}

export function raftDayStart(dayKey: DayKey): number {
  return dayStartAt(dayKey, currentConfig(primed()));
}

export function raftDayClose(dayKey: DayKey): number {
  return raftDayStart(addDays(dayKey, 1)) + CLOSE_GRACE_MS;
}

export function raftSeed(moduleId: string, kind: string, key: string): number {
  return seedFor(realIO().spaceId, moduleId, kind, key);
}

export function dailySeed(moduleId: string, kind: string, dayKey: DayKey): number {
  return raftSeed(moduleId, kind, dayKey);
}

let creating: Promise<void> | null = null;

/** One attempt at a time, however many components use the hook. */
function ensureConfig(): Promise<void> {
  creating ??= ensureConfigCore(realIO()).finally(() => {
    creating = null;
  });
  return creating;
}

export function useRaftDay(): RaftDay {
  const { doc } = useDoc<RaftDayDoc>(CONFIG_COLL, CONFIG_ID);
  const { online } = useConnection();
  const signedIn = useSession().status === 'ready';
  const stored = useMemo(() => (doc && doc.rev > 0 ? parseConfig(doc.data) : null), [doc]);
  const known = stored !== null;

  useEffect(() => {
    if (known || !signedIn) return;
    ensureConfig().catch((err: unknown) => {
      if (!(err instanceof OfflineError)) warnDev('could not store the Raft day', err); // offline: retried on reconnect
    });
  }, [known, signedIn, online]);

  // `at` moves at rollover and when the app comes back to the foreground.
  const read = useCallback(
    (at: number) => {
      const cfg = stored ?? configFor(deviceZone(), at);
      const dayKey = dayKeyAt(at, cfg);
      return { cfg, dayKey, next: dayStartAt(addDays(dayKey, 1), cfg) };
    },
    [stored],
  );
  const at = useClockAt((t) => read(t).next + 500);
  const { cfg, dayKey, next } = read(at);
  const setZone = useCallback((zone: string) => setZoneCore(realIO(), zone), []);

  return useMemo(
    () => ({ dayKey, ready: known, provisional: !known, zone: cfg.zone, nextRolloverAt: next, setZone }),
    [dayKey, known, cfg.zone, next, setZone],
  );
}

