// The routing table (spec 4.6) and the daily digest plan. Pure, no DOM, no SDK: meta-push imports this file
// in the Worker and uses both functions unchanged.
import { NOTIFY_CONFIG } from '../config';
import type { Delivery, DigestContext, DigestState, Notice, RecipientState, RouteReason } from '../types';
import { classOn } from './prefs';
import { addDays, dayDiff, inQuietHours, nextTimeOfDay } from './time';

export interface RouteResult { how: Delivery; at?: number; reason: RouteReason }

type Routable = Pick<Notice, 'cls' | 'kind'> & { moduleId?: string };

/** Decide how one notice reaches one recipient. First matching row of the table wins. */
export function route(n: Routable, r: RecipientState, nowMs: number): RouteResult {
  const { budget, lowKeyKinds } = NOTIFY_CONFIG;
  if (r.present) return { how: 'toast', reason: 'present' };
  if (!r.pushAvailable) return { how: 'inbox-only', reason: 'no-push' };
  if (!classOn(r.prefs, n)) return { how: 'inbox-only', reason: 'class-off' };
  if (n.cls === 'app') return { how: 'inbox-only', reason: 'bottle' };
  if (lowKeyKinds.includes(n.kind)) return { how: 'inbox-only', reason: 'low-key' };
  if (r.prefs.quietUntil !== null && r.prefs.quietUntil > nowMs) {
    return { how: 'hold-until', at: r.prefs.quietUntil, reason: 'quiet-tide' };
  }
  const q = r.prefs.quietHours;
  if (q.on && inQuietHours(nowMs, r.tz, q.start, q.end)) {
    return { how: 'hold-until', at: nextTimeOfDay(nowMs, r.tz, q.end), reason: 'quiet-hours' };
  }
  if (n.cls === 'partner') {
    if (n.kind.startsWith('touch.') && r.sentToday.touch >= budget.touchPushPerDay) {
      return { how: 'inbox-only', reason: 'touch-budget' };
    }
    return { how: 'push-now', reason: 'ok' };
  }
  // class 'turn'
  if (r.sentToday.turn >= budget.turnPushPerDay) return { how: 'inbox-only', reason: 'turn-budget' };
  if (r.sentToday.system >= budget.systemPushPerDay) return { how: 'inbox-only', reason: 'system-budget' };
  if (r.lastTurnPushAt !== null && nowMs - r.lastTurnPushAt < budget.turnPushGapMs) {
    return { how: 'hold-until', at: r.lastTurnPushAt + budget.turnPushGapMs, reason: 'bundle' };
  }
  return { how: 'push-now', reason: 'ok' };
}

export interface DigestResult { send: 'bottle' | 'farewell' | 'none'; next: DigestState }

/**
 * What the daily digest slot does for one member (evaluated by meta-push at their `digestTime`).
 * `d.lastForegroundDay` comes from this kit's state document; meta-push owns the other counters.
 */
export function digestPlan(d: DigestState, ctx: DigestContext): DigestResult {
  const { budget, digest } = NOTIFY_CONFIG;
  // A new week starts the weekly count again.
  const sentThisWeek = d.week === ctx.week ? d.sentThisWeek : 0;
  // Opening the app on or after the day of the last digest clears the back-off.
  const opened = d.lastSentDay === null || (d.lastForegroundDay !== null && d.lastForegroundDay >= d.lastSentDay);
  const unopenedRun = opened ? 0 : d.unopenedRun;
  const farewellSent = opened ? false : d.farewellSent;
  const base: DigestState = { ...d, week: ctx.week, sentThisWeek, unopenedRun, farewellSent };
  const none: DigestResult = { send: 'none', next: base };

  if (ctx.prefs.digestTime === null || !ctx.prefs.classes.app || ctx.quietTide) return none;
  // An empty bottle sends nothing at all, not even the farewell.
  if (ctx.bottleCount === 0 || farewellSent) return none;
  if (sentThisWeek >= budget.appPushPerWeek || ctx.systemSentToday >= budget.systemPushPerDay) return none;
  if (d.lastSentDay === ctx.today) return none; // one a day

  const quietDays = d.lastForegroundDay === null ? 0 : dayDiff(d.lastForegroundDay, ctx.today);
  if (quietDays >= digest.quietDaysBeforeFarewell) {
    return {
      send: 'farewell',
      next: { ...base, farewellSent: true, lastSentDay: ctx.today, sentThisWeek: sentThisWeek + 1 },
    };
  }
  if (unopenedRun >= digest.unopenedBeforeHalving && d.lastSentDay === addDays(ctx.today, -1)) return none;
  return {
    send: 'bottle',
    next: { ...base, lastSentDay: ctx.today, sentThisWeek: sentThisWeek + 1, unopenedRun: unopenedRun + 1 },
  };
}
