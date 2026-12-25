// Everything this module remembers about one phone. Nothing in this file is ever synced: that is the promise
// Lantern Hour makes. Stored values may be old or odd, so every reader checks what it finds.
import { useCallback, useMemo } from 'react';
import { getPref, setPref, usePref } from '@/core/prefs';
import { LANTERN } from '../constants';
import { CUSTOM_ITEM, DEFAULT_ITEM_IDS, LANTERN_ITEMS } from '../content/lantern';
import type { LanternItem } from '../content/lantern';
import { readNight } from '../logic/lantern';
import type { LanternNight } from '../logic/lantern';

export type LanternItemRef = { id: string } | { custom: string };
export type ItemTrio = [LanternItemRef, LanternItemRef, LanternItemRef];
export interface LanternPrefs {
  setupDone: boolean;
  items: ItemTrio;
  lightAt: { h: number; m: number } | null;
  dimScene: boolean;
}
export interface EchoPrefs { input: 'hold' | 'tap'; gentler: boolean }

const KEY = {
  lantern: 'pet-rituals.lantern', night: 'pet-rituals.lantern.night', echo: 'pet-rituals.echo',
  heard: 'pet-rituals.heard', rippled: 'pet-rituals.rippled', seen: 'pet-rituals.seen',
} as const;
const HEARD_MAX = 20;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const intIn = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max;

// ---- Lantern Hour ----------------------------------------------------------------------------------------------

const DEFAULT_ITEMS = DEFAULT_ITEM_IDS.map((id) => ({ id })) as ItemTrio;
export const DEFAULT_LANTERN: LanternPrefs = { setupDone: false, items: DEFAULT_ITEMS, lightAt: null, dimScene: true };

export const refKey = (r: LanternItemRef): string => ('id' in r ? r.id : `own:${r.custom}`);
function readRef(v: unknown): LanternItemRef | null {
  if (!isRecord(v)) return null;
  if (typeof v.id === 'string') return LANTERN_ITEMS.some((i) => i.id === v.id) ? { id: v.id } : null;
  const own = typeof v.custom === 'string' ? v.custom.trim().slice(0, LANTERN.customMax) : '';
  return own ? { custom: own } : null;
}
export function readLantern(raw: unknown): LanternPrefs {
  if (!isRecord(raw)) return DEFAULT_LANTERN;
  const refs = (Array.isArray(raw.items) ? raw.items : []).map(readRef).filter((r) => r !== null);
  const sound = refs.length === 3 && new Set(refs.map(refKey)).size === 3;
  const at = raw.lightAt;
  return {
    setupDone: raw.setupDone === true,
    items: sound ? (refs as ItemTrio) : DEFAULT_ITEMS,
    lightAt: isRecord(at) && intIn(at.h, 23) && intIn(at.m, 59) ? { h: at.h, m: at.m } : null,
    dimScene: raw.dimScene !== false,
  };
}
export function useLanternPrefs(): [LanternPrefs, (patch: Partial<LanternPrefs>) => void] {
  const [raw] = usePref<unknown>(KEY.lantern, null);
  const prefs = useMemo(() => readLantern(raw), [raw]);
  const patch = useCallback((next: Partial<LanternPrefs>) => setPref(KEY.lantern, { ...readLantern(getPref<unknown>(KEY.lantern, null)), ...next }), []);
  return [prefs, patch];
}
/** The bank item behind a choice, or the person's own words dressed the same way. */
export function lanternItem(ref: LanternItemRef): LanternItem {
  if ('custom' in ref) return { id: refKey(ref), label: ref.custom, hint: CUSTOM_ITEM.hint, icon: CUSTOM_ITEM.icon, kind: 'tick' };
  return LANTERN_ITEMS.find((i) => i.id === ref.id) ?? LANTERN_ITEMS[0];
}

/** The stored evening, tonight's or an older one that was never put out. */
export const nightRecord = (): LanternNight | null => readNight(getPref<unknown>(KEY.night, null));
export const saveNight = (rec: LanternNight): void => setPref(KEY.night, rec);
export function useNightRecord(): LanternNight | null {
  const [raw] = usePref<unknown>(KEY.night, null);
  return useMemo(() => readNight(raw), [raw]);
}

// ---- breath echoes ---------------------------------------------------------------------------------------------

const readEcho = (raw: unknown): EchoPrefs => ({
  input: isRecord(raw) && raw.input === 'tap' ? 'tap' : 'hold',
  gentler: isRecord(raw) && raw.gentler === true,
});
export function useEchoPrefs(): [EchoPrefs, (patch: Partial<EchoPrefs>) => void] {
  const [raw] = usePref<unknown>(KEY.echo, null);
  const prefs = useMemo(() => readEcho(raw), [raw]);
  const patch = useCallback((next: Partial<EchoPrefs>) => setPref(KEY.echo, { ...readEcho(getPref<unknown>(KEY.echo, null)), ...next }), []);
  return [prefs, patch];
}

const NONE: string[] = [];
const readHeard = (raw: unknown): string[] => (Array.isArray(raw) ? raw.filter((id) => typeof id === 'string') : NONE);
/** Echoes played on this phone. Only the "new" dot reads it; the recorder never learns of it. */
export function useHeard(): string[] {
  const [raw] = usePref<unknown>(KEY.heard, null);
  return useMemo(() => readHeard(raw), [raw]);
}
export function markHeard(id: string): void {
  const before = readHeard(getPref<unknown>(KEY.heard, null));
  setPref(KEY.heard, [id, ...before.filter((x) => x !== id)].slice(0, HEARD_MAX));
}

const readRippled = (raw: unknown): Record<string, string> =>
  (isRecord(raw) ? Object.fromEntries(Object.entries(raw).filter((e): e is [string, string] => typeof e[1] === 'string')) : {});
export function useRippled(): Record<string, string> {
  const [raw] = usePref<unknown>(KEY.rippled, null);
  return useMemo(() => readRippled(raw), [raw]);
}
/** `alive`: ids that still exist; marks of drifted echoes are dropped. */
export function markRippled(id: string, today: string, alive: readonly string[]): void {
  const kept = Object.entries(readRippled(getPref<unknown>(KEY.rippled, null))).filter(([k]) => alive.includes(k));
  setPref(KEY.rippled, { ...Object.fromEntries(kept), [id]: today });
}

// ---- Raft Up ---------------------------------------------------------------------------------------------------

/** Whether this phone has already dropped the Pearl of a night. */
export function pearlShown(night: string): boolean {
  const raw = getPref<unknown>(KEY.seen, null);
  return isRecord(raw) && raw.raftNight === night;
}
export const markPearlShown = (night: string): void => setPref(KEY.seen, { raftNight: night });
