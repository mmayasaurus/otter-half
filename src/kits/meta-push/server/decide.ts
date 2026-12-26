// How one bottle reaches one member (spec 4.9), and what the daily slot does (4.11). Pure.
import type { Delivery, DigestGate, DigestState, NotifyLogic, NotifyPrefs, PushNotice, PushReason, RecipientState } from './types';

export interface Verdict { how: Delivery; at?: number; reason: PushReason }

/** meta-notify's table with two rows in front: never about my own action, never about something settled. */
export function decide(
  logic: Pick<NotifyLogic, 'route'>,
  n: Pick<PushNotice, 'from' | 'to' | 'cls' | 'kind' | 'moduleId' | 'resolvedAt'>,
  r: RecipientState,
  nowMs: number,
): Verdict {
  if (n.from === n.to) return { how: 'inbox-only', reason: 'own-action' };
  if (n.resolvedAt !== undefined) return { how: 'inbox-only', reason: 'resolved' };
  return logic.route(n, r, nowMs);
}

export interface DigestInput {
  pushAvailable: boolean;
  present: boolean;
  awayUntilMs: number | null;
  tuckedIn: boolean;
  nowMs: number;
  today: string;
  week: string;
  bottleCount: number;
  prefs: NotifyPrefs;
  systemSentToday: number;
}

/** The gates in front of digestPlan. A gated slot leaves the digest state exactly as it was. */
export function decideDigest(
  logic: Pick<NotifyLogic, 'digestPlan'>,
  d: DigestState,
  c: DigestInput,
): { send: 'bottle' | 'farewell' | 'none'; next: DigestState; gate: DigestGate } {
  const gate = (g: DigestGate) => ({ send: 'none' as const, next: d, gate: g });
  if (!c.pushAvailable) return gate('no-push');
  if (c.present) return gate('present');
  if (c.awayUntilMs !== null && c.awayUntilMs > c.nowMs) return gate('away');
  if (c.tuckedIn) return gate('tucked');
  const plan = logic.digestPlan(d, {
    today: c.today,
    week: c.week,
    bottleCount: c.bottleCount,
    prefs: c.prefs,
    quietTide: c.prefs.quietUntil !== null && c.prefs.quietUntil > c.nowMs,
    systemSentToday: c.systemSentToday,
  });
  return { ...plan, gate: 'plan' };
}

/** The Monday of a day key's week, as the weekly budget's label. */
export function weekOf(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export const NEW_DIGEST: Readonly<DigestState> = {
  lastSentDay: null, lastForegroundDay: null, unopenedRun: 0, sentThisWeek: 0, week: '', farewellSent: false,
};
