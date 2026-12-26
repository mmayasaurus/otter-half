// The Tide Pool: one shared weekly water level, derived from day marks (spec 4.5).
import { useMemo } from 'react';
import { OfflineError, db, now, useSession } from '@/core/sdk';
import { link } from '@/core/nav';
import { activity, day, rewards, stats, useToday as useDayKey } from '@/core/services';
import type { GrantReceipt } from '@/core/services';
import { COLL, COVE, KIT_ID } from './constants';
import { POOL, REWARD_REASON } from './content/copy';
import { useEngine, useLists } from './hooks';
import { addDays, prevWeek, weekOf, weekStart } from './logic/dates';
import { restDaySet } from './logic/due';
import { poolState, sparkleOf } from './logic/poolMath';
import { crew, crewOrNull, marks, memberOf, settingsDoc, weekDoc } from './store';
import type { DayMark, LocalDay, PoolResult, TidePoolView, WeekDoc } from './types';

const weekMarks = (week: string): DayMark[] => {
  const from = weekStart(week);
  const to = addDays(from, 6);
  return marks().filter((m) => m.day >= from && m.day <= to);
};

/** Days of the week, up to today, on which at least one of us was in Low Tide. */
function restDaysIn(week: string, today: LocalDay): number {
  const from = weekStart(week);
  const end = addDays(from, 6);
  const to = end < today ? end : today;
  const rest = new Set<LocalDay>();
  for (const id of crewOrNull()?.ids ?? []) for (const d of restDaySet(memberOf(id), from, to)) rest.add(d);
  return rest.size;
}

/** What flows over from the week before: a quarter of its level, or nothing when that week never happened. */
function carryInto(week: string): number {
  const before = prevWeek(week);
  const doc = weekDoc(before);
  if (!doc) return 0;
  return poolState({ marks: weekMarks(before), carried: doc.carried ?? 0, restDays: 0, paid: 0 }).carryOut;
}

export function poolOf(week: string, today: LocalDay): PoolResult & { carried: number } {
  const doc = weekDoc(week);
  const carried = doc?.sealedAt ? (doc.carried ?? 0) : carryInto(week);
  const paid = doc?.paid.t3 ? 3 : doc?.paid.t2 ? 2 : doc?.paid.t1 ? 1 : 0;
  return { ...poolState({ marks: weekMarks(week), carried, restDays: restDaysIn(week, today), paid }), carried };
}

/** Seal the week's carry once. Compare-and-set, so both phones agree; sparkle that arrived first is kept. */
export async function sealWeek(week: string): Promise<void> {
  if (weekDoc(week)?.sealedAt) return;
  const carried = carryInto(week);
  try {
    await db.update<Partial<WeekDoc>>(COLL.weeks, week, (cur) =>
      cur?.sealedAt ? cur : { ...cur, carried, sealedAt: now(), sparkle: cur?.sparkle ?? 0, paid: cur?.paid ?? {} });
  } catch (error) {
    if (!(error instanceof OfflineError)) throw error;
  }
}

const paying = new Map<string, Promise<GrantReceipt>>();
/** Pay one tide mark. Idempotent: whichever phone notices first pays, the other one finds the key used. `quiet`: a care toast tells it. */
export function payTier(week: string, tier: 1 | 2 | 3, quiet = false): Promise<GrantReceipt> {
  const key = `${KIT_ID}:pool:${week}:t${tier}`;
  const running = paying.get(key);
  if (running) return running;
  const task = (async () => {
    const amounts = COVE.poolTierRewards[tier - 1];
    const receipt = await rewards.grant({ feature: KIT_ID, reason: REWARD_REASON.pool[tier - 1], ...amounts, key, quiet });
    await db.merge(COLL.weeks, week, { paid: { [`t${tier}`]: now() } });
    if (!receipt.duplicate) {
      await activity.post({ feature: 'pet-cove', text: POOL.feed[tier - 1], link: link('pet-cove'), together: true, key });
      await stats.record(KIT_ID, { result: 'done', mode: 'pool-tier', vs: 'partner', key });
    }
    return receipt;
  })().finally(() => paying.delete(key));
  paying.set(key, task);
  return task;
}

/** Grant every mark the water has passed that nobody has paid yet. */
export async function payTiers(week: string, today: LocalDay): Promise<void> {
  const { reached } = poolOf(week, today);
  const paid = weekDoc(week)?.paid ?? {};
  for (const tier of [1, 2, 3] as const) {
    if (tier <= reached && !paid[`t${tier}`]) await payTier(week, tier);
  }
}

/** Both of us switched "show our colors" on. */
export function colorsShown(): boolean {
  const c = crewOrNull();
  const votes = settingsDoc().showColors ?? {};
  return c !== null && c.ids.length === 2 && c.ids.every((id) => votes[id] === true);
}

export function useTidePool(): TidePoolView {
  useEngine();
  const today = useDayKey();
  const lists = useLists([COLL.days, COLL.weeks, COLL.members, COLL.raft]);
  const session = useSession();
  return useMemo(() => {
    const week = weekOf(today);
    const p = poolOf(week, today);
    const view: TidePoolView = {
      week, level: p.level, tiers: p.tiers, reached: p.reached, carried: p.carried, sparkle: sparkleOf(weekDoc(week)?.sparkle),
    };
    if (session.me && colorsShown()) {
      const { me } = crew();
      const all = weekMarks(week);
      const sum = (mine: boolean): number => poolState({ marks: all.filter((m) => (m.by === me.id) === mine), carried: 0, restDays: 0, paid: 0 }).drops;
      view.split = { mine: sum(true), theirs: sum(false) };
    }
    return view;
  }, [today, lists, session]);
}

/** The Monday-start week key of a timestamp on my calendar. */
export const weekNow = (): string => weekOf(day.today());
