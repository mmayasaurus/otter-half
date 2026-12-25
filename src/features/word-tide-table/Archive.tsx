// Every past table, and how many days made each tide (spec 3.9).
import { useMemo, useState, type ReactElement } from 'react';
import { go, link } from '@/core/nav';
import { useMe } from '@/core/sdk';
import { Button, Card, EmptyState, ListRow, Screen, Section, Skeleton } from '@/core/ui';
import { useRaftDay } from '@/kits/word-duo-kit';
import { LINES, TIDES, tideOf } from './content';
import { dayShort, MODULE, monthTitle } from './rules';
import { useDayRecords, usePastTables, type StoredTable } from './store';
import { DayClosers } from './Today';
import type { DayRecord, TideId } from './types';

const PAGE = 60;

function TideLog({ records }: { records: ReadonlyMap<string, DayRecord> }): ReactElement | null {
  const counts = useMemo(() => {
    const out = new Map<TideId, number>();
    for (const r of records.values()) if (r.bothPlayed && r.tide) out.set(r.tide, (out.get(r.tide) ?? 0) + 1);
    return out;
  }, [records]);
  if (counts.size === 0) return null;
  return (
    <Section title="Tide log">
      <ul className="grid grid-cols-3 gap-2">
        {TIDES.map(({ id, name, max }) => {
          const n = counts.get(id) ?? 0;
          return (
            <li key={id} className="relative overflow-hidden rounded-control border border-line bg-surface px-2 pt-2 pb-3 text-center" aria-label={`${name}, ${n} ${n === 1 ? 'day' : 'days'}`}>
              {n > 0 && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 bg-cove-soft" style={{ height: `${(max / 18) * 100}%` }} />}
              <span className="relative block text-sm leading-tight font-bold text-ink">{name}</span>
              <span className="nums relative block font-display text-xl font-bold text-ink">× {n}</span>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

export function Archive(): ReactElement {
  const me = useMe();
  const { dayKey } = useRaftDay();
  const { tables, loading } = usePastTables(dayKey);
  const { records } = useDayRecords();
  const [limit, setLimit] = useState(PAGE);
  const months = useMemo(() => {
    const out: { title: string; days: StoredTable[] }[] = [];
    for (const day of tables.slice(0, limit)) {
      const title = monthTitle(day.dayKey);
      if (out.at(-1)?.title !== title) out.push({ title, days: [] });
      out.at(-1)!.days.push(day);
    }
    return out;
  }, [tables, limit]);

  const note = (key: string): string | null => {
    const record = records.get(key);
    if (record?.bothPlayed && record.tide) return tideOf(record.tide).name;
    const line = record?.members?.[me.id];
    return line?.drops.some((d) => d !== null) ? `${line.total} of 9` : null;
  };
  return (
    <Screen title="Archive">
      <DayClosers today={dayKey} />
      {loading ? <Skeleton variant="card" height={240} /> : tables.length === 0 ? (
        <EmptyState icon="🐚" title={LINES.archiveEmpty} body={LINES.archiveEmptyHint} action={<Button variant="secondary" onClick={() => go(link(MODULE, '/'))}>Today's table</Button>} />
      ) : (
        <>
          <TideLog records={records} />
          {months.map(({ title, days }) => (
            <Section key={title} title={title}>
              <Card padded={false}>
                {days.map((day) => (
                  <ListRow
                    key={day.dayKey} title={dayShort(day.dayKey)} chevron
                    subtitle={[day.table && `${day.table.code.len} letters`, note(day.dayKey)].filter(Boolean).join(' · ')}
                    onClick={() => go(link(MODULE, `/shore/${day.dayKey}`))}
                  />
                ))}
              </Card>
            </Section>
          ))}
          {tables.length > limit && <Button className="mt-4" variant="secondary" block onClick={() => setLimit((n) => n + PAGE)}>Show older</Button>}
        </>
      )}
    </Screen>
  );
}
