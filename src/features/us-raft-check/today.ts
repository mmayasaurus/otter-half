// The one line Raft Check may put on Home (spec 7). Loaded with the registry, so it imports only @/core.
import { useMe, usePartner, useCollection, now } from '@/core/sdk';
import { day, useMySetting, useSpaceSetting, useToday } from '@/core/services';
import type { CheckDoc, Prefs } from './types';

export interface TodayInput {
  checks: readonly { id: string; data: CheckDoc }[];
  me: string;
  partner: { id: string; name: string } | null;
  opened: string | null;
  invite: boolean;
  /** 0 Sunday */
  ritualDay: number;
  today: string;
  now: number;
  week: string;
  dayOf: (ts: number) => string;
}
export interface TodayLine { label: string; state: 'open' | 'done' | 'saved-for-partner'; sub: string }

const WEEK_MS = 7 * 86_400_000;
const weekday = (key: string): number => new Date(`${key}T00:00:00Z`).getUTCDay();

export function todayLine({ checks: all, me, partner, opened, invite, ritualDay, today, now: at, week, dayOf }: TodayInput): TodayLine | null {
  if (!partner) return null;
  const known = all.filter((c) => c.data?.v === 1);
  const checks = known.filter((c) => !c.data.deletedAt);
  const own = checks.filter((c) => c.data.mode === 'own').map((c) => ({ id: c.id, mine: c.data.at?.[me], theirs: c.data.at?.[partner.id] }))
    .sort((a, b) => Math.max(b.mine ?? 0, b.theirs ?? 0) - Math.max(a.mine ?? 0, a.theirs ?? 0));
  const recent = (t: number | undefined): t is number => t !== undefined && at - t <= WEEK_MS;

  const pair = own.find((c) => c.mine !== undefined && c.theirs !== undefined);
  if (pair && pair.id !== opened && recent(Math.max(pair.mine ?? 0, pair.theirs ?? 0))) return { label: 'Your Raft Check is ready to open', state: 'open', sub: `/check/${pair.id}` };
  const theirs = own.find((c) => c.mine === undefined && recent(c.theirs));
  if (theirs) return { label: `${partner.name} left their half of the Raft Check`, state: 'open', sub: `/check/${theirs.id}` };
  const mine = own.find((c) => c.theirs === undefined && c.mine !== undefined && dayOf(c.mine) === today);
  if (mine) return { label: 'Your half is tucked in', state: 'saved-for-partner', sub: `/check/${mine.id}` };

  const finished = (c: { data: CheckDoc }): number | null => {
    if (c.data.mode === 'room') return c.data.room?.endedHow === 'finished' && c.data.room.together ? c.data.room.endedAt ?? null : null;
    const a = c.data.at?.[me];
    const b = c.data.at?.[partner.id];
    return a !== undefined && b !== undefined ? Math.max(a, b) : null;
  };
  const doneToday = checks.find((c) => {
    const t = finished(c);
    return t !== null && dayOf(t) === today;
  });
  if (doneToday) return { label: 'Raft Check, done together', state: 'done', sub: `/check/${doneToday.id}` };
  if (invite && weekday(today) === ritualDay && !known.some((c) => c.data.week === week && finished(c) !== null)) return { label: 'Fancy a Raft Check?', state: 'open', sub: '' };
  return null;
}

export function useRaftCheckToday(): { id: string; label: string; icon: string; state: TodayLine['state']; link: string; order: number } | null {
  const me = useMe();
  const partner = usePartner();
  const { docs, loading } = useCollection<CheckDoc>('us-raft-check.sessions');
  const today = useToday();
  const [prefs] = useMySetting<Partial<Prefs>>('us-raft-check.prefs', {});
  const [opened] = useMySetting<string | null>('us-raft-check.opened', null);
  const [ritualDay] = useSpaceSetting<number>('us-raft-check.day', 0);
  if (loading) return null;
  const line = todayLine({
    checks: docs, me: me.id, partner, opened, invite: prefs.invite !== false, ritualDay, today, now: now(), week: day.weekKey(today), dayOf: (t) => day.key(t),
  });
  return line && { id: 'raft-check', label: line.label, icon: '🛶', state: line.state, link: `/f/us-raft-check${line.sub}`, order: 60 };
}
