// "Last week, gently" (spec 4.13, card 3): on the Insights page, and once as a card on Home when a new week opens.
import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useFeature } from '@/core/registry';
import { useToday } from '@/core/services';
import { Button, Card, ListRow, Row, Section } from '@/core/ui';
import { useCareRange } from '@/kits/pet-cove-kit';
import { addDays, weekDays, weekKeyOf } from '../days';
import { composeWeekly, inWindow, isReady } from '../insights';
import type { Weekly } from '../insights';
import { useWeeklySeen } from '../store';
import type { EntryRow, LocalDay, MemberId } from '../types';

/** My care kinds per day between two days, inclusive. */
export function useMyCareKinds(from: LocalDay, to: LocalDay, meId: MemberId): Map<LocalDay, Set<string>> {
  const log = useCareRange(from, to);
  return useMemo(() => {
    const care = new Map<LocalDay, Set<string>>();
    for (const c of log) if (c.by === meId) care.set(c.day, (care.get(c.day) ?? new Set()).add(c.kind));
    return care;
  }, [log, meId]);
}

export function weeklyOf(entries: readonly EntryRow[], today: LocalDay, meId: MemberId, care: ReadonlyMap<LocalDay, ReadonlySet<string>>): Weekly | null {
  const week = weekDays(addDays(today, -7));
  return composeWeekly({ weekKey: weekKeyOf(week[0]), memberId: meId, entries: entries.filter((e) => week.includes(e.day)), care });
}

export function WeeklyText({ weekly, children }: { weekly: Weekly; children?: ReactNode }): ReactNode {
  const nav = useNav();
  const calm = useFeature('pet-calm').feature;
  return (
    <>
      <Card><div className="grid gap-1.5 text-ink">{weekly.sentences.map((s) => <p key={s}>{s}</p>)}</div>{children}</Card>
      {weekly.soft && calm && <Card padded={false}><ListRow leading="🪨" clamp={false} title="Something steadying, from the In the Lee shelf" onClick={() => nav.open('pet-calm', '/?shelf=lee&from=pet-checkin')} /></Card>}
    </>
  );
}

function FreshWeek({ entries, today, meId, onDismiss }: { entries: readonly EntryRow[]; today: LocalDay; meId: MemberId; onDismiss(): void }): ReactNode {
  const nav = useNav();
  const week = weekDays(addDays(today, -7));
  const care = useMyCareKinds(week[0], week[6], meId);
  const weekly = useMemo(() => weeklyOf(entries, today, meId, care), [entries, today, meId, care]);
  if (!weekly) return null;
  return (
    <Section title="Last week, gently" className="mt-0">
      <WeeklyText weekly={weekly}>
        <Row gap={2} wrap className="mt-3">
          <Button size="sm" variant="secondary" onClick={onDismiss}>Put it away</Button>
          <Button size="sm" variant="ghost" onClick={() => nav.go('/insights')}>Insights</Button>
        </Row>
      </WeeklyText>
    </Section>
  );
}

/** Nothing at all until Insights are ready, and nothing again once this week's card was put away. */
export function WeeklyHomeCard({ entries, meId }: { entries: readonly EntryRow[]; meId: MemberId }): ReactNode {
  const today = useToday();
  const [seen, setSeen] = useWeeklySeen();
  const ready = useMemo(() => isReady(inWindow(entries, today)), [entries, today]);
  const key = weekKeyOf(addDays(today, -7));
  if (!ready || seen === key) return null;
  return <FreshWeek entries={entries} today={today} meId={meId} onDismiss={() => void setSeen(key).catch((e: unknown) => console.warn('[pet-checkin]', e))} />;
}
