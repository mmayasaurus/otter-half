// The next four key dates, on the page.
import { useMemo, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { Button, Card, ListRow, Section } from '@/core/ui';
import { useKeyDates, useUs } from '@/kits/us-common-kit';
import { COPY } from '../content/copy';
import { countdownLabel, dateSubline, stripDates } from '../keyDateView';
import { useInstalled } from '../platform';
import { ROW } from './narrow';
import { DateEmoji, DateTitle } from './rows';

export function KeyDateStrip({ onSince }: { onSince(): void }): ReactElement {
  const { today } = useUs();
  const nav = useNav();
  const dates = useKeyDates();
  const calendar = useInstalled().has('us-calendar');
  const rows = useMemo(() => stripDates(dates, today), [dates, today]);
  return (
    <Section title={COPY.dates.title} action={<Button size="sm" variant="ghost" onClick={() => nav.go('/dates')}>{COPY.dates.all}</Button>}>
      <Card padded={rows.length === 0 ? 'md' : false}>
        {rows.length === 0 ? (
          <div className="flex flex-col items-start gap-1">
            <p className="text-ink-2">{COPY.dates.muted}</p>
            <Button variant="ghost" size="sm" className="-ml-2" onClick={() => nav.go('/dates/new')}>{COPY.addDate}</Button>
          </div>
        ) : (
          rows.map(({ date, occ }) => (
            <ListRow
              key={date.id}
              className={ROW}
              clamp={false}
              chevron={false}
              leading={<DateEmoji emoji={date.emoji} today={occ.inDays === 0} />}
              title={<DateTitle date={date} />}
              subtitle={dateSubline(date, occ, today)}
              trailing={<span className="nums whitespace-nowrap">{countdownLabel(occ.inDays)}</span>}
              onClick={() => (date.fixed ? onSince() : nav.go(`/date/${encodeURIComponent(date.id)}`))}
            />
          ))
        )}
      </Card>
      {calendar && rows.length > 0 ? <p className="px-1 text-sm text-ink-3">{COPY.dates.shared}</p> : null}
    </Section>
  );
}
