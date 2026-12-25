// The weekly Tide Goal: tiers, their one-off grants and healing (spec 4.6). Points are always derived.
import { casUpdate } from './cas';
import { COLL, RHYTHM, STATE_COUNTS } from './config';
import { today } from './clock';
import { addDays, dayKeyAt } from './daykey';
import type { TierKey, WeekDoc } from './docs';
import { addWeeks, isoWeekOf } from './isoweek';
import { tierFor, weekPoints } from './marks';
import { crew, db, serverNow } from './platform';
import type { BatchOp } from './platform';
import { port } from './ports';
import { milestone } from './purse';
import { dayDoc, weekDoc, zoneOf } from './store';
import { t } from './strings';

type Tier = 1 | 2 | 3;
const TIERS: readonly Tier[] = [1, 2, 3];

/** Set by RhythmHost from `useUnlock('meta.tide-goal')`. Until it is open no tier is recorded or paid. */
let openedAt: number | null = null;
export function setTideGate(gate: { open: boolean; openedAt?: number }): void {
  openedAt = gate.open ? (gate.openedAt ?? serverNow()) : null;
}

/** ISO weeks that may pay: from the week the goal opened (at most the loaded window back) to tomorrow's week. */
export function payingWeeks(now = today()): string[] {
  if (openedAt === null) return [];
  const first = isoWeekOf(dayKeyAt(openedAt, zoneOf()));
  const oldest = isoWeekOf(addDays(now, -RHYTHM.windowBack));
  const last = isoWeekOf(addDays(now, 1)); // a partner further east may already be in the next week
  const out: string[] = [];
  for (let week = first > oldest ? first : oldest; week <= last; week = addWeeks(week, 1)) out.push(week);
  return out;
}

export async function countTides(): Promise<void> {
  const c = crew();
  if (!c) return;
  for (const week of payingWeeks()) {
    const points = weekPoints(week, dayDoc, c.members);
    const tier = tierFor(points);
    if (tier > (weekDoc(week)?.reached ?? 0)) {
      let won: Tier[] = [];
      const at = serverNow();
      const result = await casUpdate<WeekDoc>(COLL.weeks, week, (cur) => {
        const reached = cur?.reached ?? 0;
        won = TIERS.filter((n) => n > reached && n <= tier);
        if (won.length === 0) return undefined;
        const tiers = { ...cur?.tiers };
        for (const n of won) tiers[String(n) as TierKey] = { at };
        return { ...cur, week, points: Math.max(points, cur?.points ?? 0), reached: tier, tiers };
      });
      if (!result.ok) return; // offline or contended: the next run picks it up
      if (result.changed) announce(week, won);
    } else if (points > (weekDoc(week)?.points ?? 0) && weekDoc(week)) {
      await db.merge(COLL.weeks, week, { points });
    }
    await payTiers(week);
  }
}

/** Only the phone that raised the mark gets here, so counters and the feed see each tier once. */
function announce(week: string, won: readonly Tier[]): void {
  const ops: BatchOp[] = [{ op: 'inc', coll: COLL.state, id: STATE_COUNTS, field: 'tideMarks', by: won.length }];
  if (won.includes(3)) ops.push({ op: 'inc', coll: COLL.state, id: STATE_COUNTS, field: 'highTides', by: 1 });
  void db.batch(ops).catch((err: unknown) => console.warn('[meta-rhythm] tide counters', err));
  port('bumpStat', 'meta-rhythm.tideGoalTiers', won.length, { for: 'raft' });
  for (const n of won) {
    port('postFeed', {
      kind: 'rhythm.tide',
      line: t(`feed.tide.${n}`),
      predicate: t(`did.tide.${n}`),
      actors: 'raft',
      weight: 2,
      dedupeKey: `rhythm.tide:${week}:${n}`,
    });
  }
}

/** One grant per tier pays the Raft's Pearls and Bond and both partners' Shells, whoever is around. */
async function payTiers(week: string): Promise<void> {
  const doc = weekDoc(week);
  for (const n of TIERS) {
    const key = String(n) as TierKey;
    if (!doc?.tiers?.[key] || doc.raftPaid?.[key]) continue;
    if (await milestone(`milestone.tide.t${n}`, `${week}:t${n}`)) {
      await db.merge(COLL.weeks, week, { raftPaid: { [key]: true } });
    }
  }
}
