// Choosing the day of the year the capsule turns on.
import { useState, type ReactElement } from 'react';
import { Button, ListRow, Select } from '@/core/ui';
import { monthDayOf } from './capsule';
import { useDates, type Us } from './useNotes';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const LENGTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const two = (n: number): string => String(n).padStart(2, '0');
export const monthDayWords = (md: string): string => `${MONTHS[Number(md.slice(0, 2)) - 1]} ${Number(md.slice(3))}`;

export function CapsuleDayPicker({ us, onPick }: { us: Us; onPick(md: string): void }): ReactElement {
  const dates = useDates();
  const since = dates.find((d) => d.id === 'together-since') ?? dates.find((d) => d.kind === 'anniversary');
  const [other, setOther] = useState(false);
  const today = monthDayOf(us.today);
  const [month, setMonth] = useState(today.slice(0, 2));
  const [dayOf, setDayOf] = useState(today.slice(3));
  const last = LENGTH[Number(month) - 1];
  const md = `${month}-${two(Math.min(Number(dayOf), last))}`;
  return (
    <div className="flex flex-col gap-2 pb-2">
      {since && <ListRow title={`Our anniversary (${monthDayWords(monthDayOf(since.day))})`} leading="💞" onClick={() => onPick(monthDayOf(since.day))} />}
      <ListRow title="Today" subtitle={monthDayWords(today)} leading="☀️" onClick={() => onPick(today)} />
      {!other ? <ListRow title="Another day" leading="📅" onClick={() => setOther(true)} /> : (
        <div className="flex flex-col gap-3 rounded-card bg-surface-2 p-3">
          <div className="grid grid-cols-2 gap-2">
            <Select label="Month" value={month} onChange={setMonth} options={MONTHS.map((label, i) => ({ value: two(i + 1), label }))} />
            <Select label="Day" value={two(Math.min(Number(dayOf), last))} onChange={setDayOf} options={Array.from({ length: last }, (_, i) => ({ value: two(i + 1), label: String(i + 1) }))} />
          </div>
          <Button onClick={() => onPick(md)}>Use {monthDayWords(md)}</Button>
        </div>
      )}
    </div>
  );
}
