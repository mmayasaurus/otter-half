// Forage's view of the world: my goals and today's entries from the kit, my small settings, and a few clocks.
import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { useFeatures } from '@/core/registry';
import { now, useSession } from '@/core/sdk';
import { day as days, settings, useMySetting, useToday as useDayKey } from '@/core/services';
import { COVE, settle, useCareItems, useCareRange, useCareToday, useToday, useVisibleRestDays } from '@/kits/pet-cove-kit';
import type { Bead, CareEntry, CareItem } from '@/kits/pet-cove-kit';
import type { GoalIdea } from './content/ideas';
import type { Blades } from './logic/beads';
import { addDays } from './logic/dates';
import type { LocalDay } from './logic/dates';
import { goalRhythm } from './logic/rhythm';
import { buildToday, idsOf } from './logic/today';
import type { TodayView } from './logic/today';
import { usePauses } from './pauses';

// ---- small settings --------------------------------------------------------------------------------------------

export interface ForageUi {
  wheneverOpen?: boolean;
  /** goal id → the rhythm band last seen on its page */
  lastBand?: Record<string, Blades>;
  /** the "belly full" moment already played on this day */
  fullHaulDay?: LocalDay;
  hintDay?: LocalDay;
  /** default true */
  celebrateFullHaul?: boolean;
}

const UI_KEY = 'pet-goals.ui';
const NO_UI: ForageUi = {};

/** My Forage settings, and a way to change some of them without touching the rest. */
export function useForageUi(): [ForageUi, (patch: ForageUi) => void] {
  const [ui] = useMySetting<ForageUi>(UI_KEY, NO_UI);
  const patch = useCallback((change: ForageUi) => {
    settings.setMine<ForageUi>(UI_KEY, { ...settings.getMine<ForageUi>(UI_KEY, NO_UI), ...change }).catch((error: unknown) => {
      console.warn('[pet-goals] a small setting was not saved', error);
    });
  }, []);
  return [ui, patch];
}

// ---- loading ---------------------------------------------------------------------------------------------------

let readyFor: string | null = null;
const READY_LIMIT_MS = 3000;

/** True once the kit has read its cache for me. Only an empty screen needs to ask: goals show as soon as they are there. */
export function useReady(): boolean {
  const meId = useSession().me?.id ?? null;
  const [ready, setReady] = useState(meId !== null && readyFor === meId);
  useEffect(() => {
    if (!meId) return;
    let alive = true;
    const done = (): void => {
      if (!alive) return;
      readyFor = meId;
      setReady(true);
    };
    if (readyFor === meId) {
      done();
      return;
    }
    const limit = setTimeout(done, READY_LIMIT_MS);
    void settle().then(done);
    return () => {
      alive = false;
      clearTimeout(limit);
    };
  }, [meId]);
  return ready;
}

// ---- goals -----------------------------------------------------------------------------------------------------

export interface MyGoals {
  meId: string;
  /** mine, tucked-away ones included */
  all: CareItem[];
  /** mine, not tucked away */
  active: CareItem[];
}

export function useMyGoals(): MyGoals {
  const meId = useSession().me?.id ?? '';
  const all = useCareItems({ owner: meId, includeArchived: true });
  return useMemo(() => ({ meId, all, active: all.filter((i) => !i.archivedAt) }), [meId, all]);
}

/** One goal by id. A goal that was made private again has a new id and remembers the old one. */
export function findGoal(items: readonly CareItem[], id: string | null | undefined): CareItem | undefined {
  return id ? items.find((i) => idsOf(i).includes(id)) : undefined;
}

/** Which modules exist in this build. */
export function useInstalled(): (moduleId: string) => boolean {
  const { features } = useFeatures();
  return useMemo(() => {
    const ids = new Set(features.map((f) => f.id));
    return (id: string) => ids.has(id);
  }, [features]);
}

/** Far enough back for "every 30 days" and for the 30-day sentence. */
const RECENT_DAYS = 31;

export interface ForageDay extends MyGoals {
  today: LocalDay;
  view: TodayView;
  entriesToday: CareEntry[];
  /** my entries of the last month, today included */
  recent: CareEntry[];
  installed: (moduleId: string) => boolean;
}

export function useForageDay(): ForageDay {
  const goals = useMyGoals();
  const today = useDayKey();
  // Low Tide is drawn by this module, so the kit is always asked for the whole list.
  const rows = useToday({ evenIfResting: true });
  const entriesToday = useCareToday();
  const range = useCareRange(addDays(today, -RECENT_DAYS), today);
  const installed = useInstalled();
  const recent = useMemo(() => range.filter((e) => e.by === goals.meId), [range, goals.meId]);
  const view = useMemo(
    () => buildToday({ rows, myItems: goals.all, myEntriesToday: entriesToday, today, recentEntries: recent, installed }),
    [rows, goals.all, entriesToday, today, recent, installed],
  );
  return useMemo(() => ({ ...goals, today, view, entriesToday, recent, installed }), [goals, today, view, entriesToday, recent, installed]);
}

/** The last fourteen days of one of my goals and how settled it is. A pause never costs anything. */
export function useGoalRhythm(item: CareItem): { score: number; beads: Bead[]; createdDay: LocalDay } {
  const meId = useSession().me?.id ?? '';
  const today = useDayKey();
  const range = useCareRange(addDays(today, -COVE.rhythmLookbackDays), today);
  const lowTide = useVisibleRestDays(meId);
  const pauses = usePauses();
  return useMemo(() => {
    const createdDay = days.key(item.createdAt);
    return { createdDay, ...goalRhythm({ item, entries: range.filter((e) => e.by === meId), pauses, lowTide, today, createdDay, viewer: meId }) };
  }, [item, range, meId, pauses, lowTide, today]);
}

/** Server time that moves on by itself exactly when the next of `moments` has passed (an undo window closing). */
export function useNowUntil(moments: readonly (number | undefined)[]): number {
  const [, again] = useReducer((n: number) => n + 1, 0);
  const at = now();
  const next = moments.reduce<number>((min, m) => (m !== undefined && m > at && m < min ? m : min), Infinity);
  useEffect(() => {
    if (!Number.isFinite(next)) return;
    const timer = setTimeout(again, Math.max(50, next - now() + 50));
    return () => clearTimeout(timer);
  }, [next]);
  return at;
}

// ---- the ideas library -------------------------------------------------------------------------------------------

let ideas: readonly GoalIdea[] | null = null;

export type IdeasState = { ideas: readonly GoalIdea[]; status: 'ready' } | { ideas: null; status: 'loading' | 'error' };

/** The library, loaded on first use. `retry` tries again after a load that went wrong (no signal, first visit). */
export function useIdeas(wanted = true): IdeasState & { retry(): void } {
  const [state, setState] = useState<'idle' | 'error' | 'ready'>(ideas ? 'ready' : 'idle');
  const [attempt, retry] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!wanted || ideas) return;
    let alive = true;
    setState('idle');
    import('./content/ideas').then(
      (m) => { ideas = m.IDEAS; if (alive) setState('ready'); },
      () => { if (alive) setState('error'); },
    );
    return () => { alive = false; };
  }, [wanted, attempt]);
  if (ideas) return { ideas, status: 'ready', retry };
  return { ideas: null, status: state === 'error' ? 'error' : 'loading', retry };
}
