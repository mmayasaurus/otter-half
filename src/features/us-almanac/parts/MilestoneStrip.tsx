// The next three milestones, on the page.
import { useMemo, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { Button, Card, formatDate, Section } from '@/core/ui';
import { useKeyDates, useUs, type KeyDate, type LocalDay, type Milestone } from '@/kits/us-common-kit';
import { COPY } from '../content/copy';
import { diff } from '../days';
import { aheadList, milestoneNote } from '../milestoneView';
import { figure, noonOf, plural, weekdayDate, weekdayName } from '../words';
import { MilestoneRow } from './rows';

export function AheadRow({ m, since, today, dates, highlight, onClick }: { m: Milestone; since: LocalDay; today: LocalDay; dates: readonly KeyDate[]; highlight?: boolean; onClick?(): void }): ReactElement {
  const days = diff(today, m.day);
  const note = milestoneNote(m, { since, today, dates });
  // Most notes name the weekday, so the date beside them need not.
  const date = note.includes(weekdayName(m.day)) ? formatDate(m.day, noonOf(today)) : weekdayDate(m.day, today);
  return (
    <MilestoneRow
      m={m}
      subtitle={`${date} · ${note}`}
      trailing={<span className="nums whitespace-nowrap">in {figure(days)} {plural(days, 'day')}</span>}
      highlight={highlight}
      onClick={onClick}
    />
  );
}

export function MilestoneStrip({ since }: { since: LocalDay }): ReactElement | null {
  const { today } = useUs();
  const nav = useNav();
  const dates = useKeyDates();
  const next = useMemo(() => aheadList(since, today).slice(0, 3), [since, today]);
  if (next.length === 0) return null;
  return (
    <Section title={COPY.milestones.section} action={<Button size="sm" variant="ghost" onClick={() => nav.go('/milestones')}>{COPY.milestones.all}</Button>}>
      <Card padded={false}>
        {next.map((m) => <AheadRow key={m.id} m={m} since={since} today={today} dates={dates} onClick={() => nav.go(`/milestone/${m.id}`)} />)}
      </Card>
    </Section>
  );
}
