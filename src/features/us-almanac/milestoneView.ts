// What the page says about milestones, on top of the kit's list of them (spec 4.4, 4.5). Pure.
import {
  milestones, nextOccurrence, type KeyDate, type LocalDay, type MemberId, type Milestone, type UsRef,
} from '@/kits/us-common-kit';
import { addDays, addYears, diff, weekday } from './days';
import { recentlyMoved, type SinceNote } from './since';
import { weekdayName } from './words';

export const milestoneRef = (m: Pick<Milestone, 'id' | 'label'>): UsRef => ({ module: 'us-almanac', kind: 'milestone', id: m.id, title: m.label, emoji: '🎉' });

/** The source the kit writes milestone keepsakes under, so two writers land on one keepsake. */
export const keepsakeSource = (m: Pick<Milestone, 'id' | 'label'>): UsRef => ({ module: 'us-common-kit', kind: 'milestone', id: m.id, title: m.label, emoji: '🎉' });

/** After today, nearest first, looking five years on. */
export const aheadList = (since: LocalDay, today: LocalDay): Milestone[] => milestones(since, addDays(today, 1), addYears(today, 5));

/** Today and before, newest first. */
export const behindList = (since: LocalDay, today: LocalDay): Milestone[] => milestones(since, since, today).reverse();

export interface Progress {
  /** 0–1 along the way from the last milestone (or the first day) to the next. */
  value: number;
  next: Milestone | null;
  today: Milestone | null;
}

/** Null when there is nothing ahead and nothing today. */
export function progress(since: LocalDay, today: LocalDay): Progress | null {
  const next = aheadList(since, today)[0] ?? null;
  const isToday = milestones(since, today, today)[0] ?? null;
  if (isToday) return { value: 1, next, today: isToday };
  if (!next) return null;
  const from = behindList(since, today)[0]?.day ?? since;
  const span = diff(from, next.day);
  const value = span > 0 ? diff(from, today) / span : 1;
  return { value: Math.min(1, Math.max(0, value)), next, today: null };
}

/** A small true thing about the day an upcoming milestone falls on. First rule that matches. */
export function milestoneNote(m: Pick<Milestone, 'day'>, ctx: { since: LocalDay; today: LocalDay; dates: readonly KeyDate[] }): string {
  const twin = ctx.dates.find((d) => !d.fixed && d.deletedAt == null && nextOccurrence(d, ctx.today).day === m.day);
  if (twin) return `the same day as ${twin.title}`;
  const name = weekdayName(m.day);
  const w = weekday(m.day);
  if (w === 0 || w === 6) return `lands on a ${name}`;
  if (w === 5) return `a ${name}. Handy.`;
  return w === weekday(ctx.since) ? `a ${name}, same as day one` : `a ${name}`;
}

// ── The celebration card ─────────────────────────────────────────────────────────────────────────────────

/** Milestones of the last seven days, today included, in the kit's order. */
export const dueList = (since: LocalDay, today: LocalDay): Milestone[] => milestones(since, addDays(today, -6), today);

/** Letters, digits, '_' and '-' only: a document id. The since day is part of it, so a corrected date starts fresh. */
export function seenId(since: LocalDay, milestoneId: string, memberId: MemberId): string {
  return `${since}.${milestoneId}.${memberId.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 40)}`;
}

/** The newest milestone I have not put away; on a shared day the year comes before the month. */
export function dueCard(due: readonly Milestone[], isSeen: (m: Milestone) => boolean): Milestone | null {
  let best: Milestone | null = null;
  // `due` is oldest day first and best kind first within a day: a strictly later day wins.
  for (const m of due) if (!isSeen(m) && (best === null || m.day > best.day)) best = m;
  return best;
}

export function whenLine(day: LocalDay, today: LocalDay): string {
  const ago = diff(day, today);
  if (ago === 0) return 'Today';
  return ago === 1 ? 'Yesterday' : `On ${weekdayName(day)}`;
}

export type MilestoneMoment = 'milestone.reached' | 'milestone.small';

/** What to repeat of the kit's daily check when a card is first shown; null leaves it all to the kit. */
export function planMoment(card: Milestone, due: readonly Milestone[], note: SinceNote | null, at: number): { moment: MilestoneMoment | null } | null {
  if (recentlyMoved(note, at)) return null;
  const first = due.find((m) => m.day === card.day);
  if (first && first.id !== card.id) return { moment: null };
  return { moment: card.kind === 'days' || card.kind === 'years' ? 'milestone.reached' : 'milestone.small' };
}
