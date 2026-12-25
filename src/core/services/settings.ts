// Small synced settings: shared by the couple, private to one member, or a switch both must turn on.
//
// Documents
//   core.settings/<safeId(key)>              { key, value }            shared by both partners
//   core.mysettings/<memberId>.<safeId(key)> { key, value }            private to that member, on all their devices
//   core.optins/<memberId>.<safeId(key)>     { key, member, on, at }   each member's side of a mutual opt-in
import { useCallback, useMemo } from 'react';
import { db, now, useDoc, useSession } from '@/core/sdk';
import { ownedId, safeId } from './ids';
import * as who from './who';

const SPACE = 'core.settings';
const MINE = 'core.mysettings';
const OPTINS = 'core.optins';

interface SettingDoc<T> {
  key: string;
  value: T;
}

interface OptInDoc {
  key: string;
  member: string;
  on: boolean;
  at: number;
}

export interface MutualOptIn {
  /** I have switched it on. */
  mine: boolean;
  /** My partner has switched it on. */
  theirs: boolean;
  /** Both have — only then is the thing behind it available. */
  active: boolean;
  /** Switch my side on or off. */
  set(on: boolean): Promise<void>;
  loading: boolean;
}

// `T` is deliberately unconstrained in the public functions below: with `T extends Json` TypeScript would infer
// the literal type of the fallback (`useMySetting('k', true)` could then never be set to false), and interfaces
// would be refused. The data layer rejects anything that is not plain JSON.
function valueOf<T>(data: SettingDoc<T> | undefined | null, fallback: T): T {
  return data && typeof data === 'object' && 'value' in data && data.value !== undefined && data.value !== null
    ? data.value
    : fallback;
}

async function setSpace<T>(key: string, value: T): Promise<void> {
  await db.set(SPACE, safeId(key), { key, value });
}

async function setMine<T>(key: string, value: T): Promise<void> {
  await db.set(MINE, ownedId(who.me().id, key), { key, value }, { private: true });
}

async function setOptIn(key: string, on: boolean): Promise<void> {
  const member = who.me();
  const data: OptInDoc = { key, member: member.id, on: Boolean(on), at: now() };
  await db.set(OPTINS, ownedId(member.id, key), data);
}

function optInOf(memberId: string | null | undefined, key: string): boolean {
  if (!memberId) return false;
  return db.get<OptInDoc>(OPTINS, ownedId(memberId, key))?.data?.on === true;
}

/** Settings for code outside React. Values come from the local cache (load the collection first if unsure). */
export const settings = {
  getSpace<T>(key: string, fallback: T): NoInfer<T> {
    return valueOf(db.get<SettingDoc<T>>(SPACE, safeId(key))?.data, fallback);
  },
  setSpace,
  getMine<T>(key: string, fallback: T): NoInfer<T> {
    const member = who.meOrNull();
    if (!member) return fallback;
    return valueOf(db.get<SettingDoc<T>>(MINE, ownedId(member.id, key))?.data, fallback);
  },
  setMine,
  /** Both sides of a mutual opt-in right now. */
  getOptIn(key: string): { mine: boolean; theirs: boolean; active: boolean } {
    const mine = optInOf(who.meOrNull()?.id, key);
    const theirs = optInOf(who.partner()?.id, key);
    return { mine, theirs, active: mine && theirs };
  },
  setOptIn,
};

/** A setting shared by both partners: `const [theme, setTheme] = useSpaceSetting('us-lists.sort', 'manual')`. */
export function useSpaceSetting<T>(key: string, fallback: T): [T, (value: T) => Promise<void>] {
  const { data } = useDoc<SettingDoc<T>>(SPACE, safeId(key));
  const set = useCallback((value: T) => setSpace(key, value), [key]);
  return [valueOf(data, fallback), set];
}

/** A setting of mine, synced across my devices and hidden from my partner. */
export function useMySetting<T>(key: string, fallback: T): [T, (value: T) => Promise<void>] {
  const meId = useSession().me?.id ?? null;
  const { data } = useDoc<SettingDoc<T>>(MINE, meId ? ownedId(meId, key) : null);
  const set = useCallback((value: T) => setMine(key, value), [key]);
  return [valueOf(data, fallback), set];
}

/** A switch that only counts when BOTH partners have turned it on (spicier content tiers and the like). */
export function useMutualOptIn(key: string): MutualOptIn {
  const session = useSession();
  const meId = session.me?.id ?? null;
  const partnerId = session.partner?.id ?? null;
  const mineDoc = useDoc<OptInDoc>(OPTINS, meId ? ownedId(meId, key) : null);
  const theirDoc = useDoc<OptInDoc>(OPTINS, partnerId ? ownedId(partnerId, key) : null);
  const set = useCallback((on: boolean) => setOptIn(key, on), [key]);
  const mine = mineDoc.data?.on === true;
  const theirs = theirDoc.data?.on === true;
  const loading = mineDoc.loading || theirDoc.loading;
  return useMemo(() => ({ mine, theirs, active: mine && theirs, set, loading }), [mine, theirs, set, loading]);
}
