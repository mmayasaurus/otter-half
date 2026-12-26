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
      countdown={`in ${figure(days)} ${plural(days, 'day')}`}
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
  // Beside the heading, or after the rows when the text is so large that it would squeeze the heading to single letters.
  const all = <Button size="sm" variant="ghost" onClick={() => nav.go('/milestones')}>{COPY.milestones.all}</Button>;
  return (
    <Section title={COPY.milestones.section} action={<span className="hidden @min-[15rem]:inline">{all}</span>}>
      <Card padded={false}>
        {next.map((m) => <AheadRow key={m.id} m={m} since={since} today={today} dates={dates} onClick={() => nav.go(`/milestone/${m.id}`)} />)}
      </Card>
      <div className="flex justify-center @min-[15rem]:hidden">{all}</div>
    </Section>
  );
}
