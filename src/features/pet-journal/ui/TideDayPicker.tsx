import type { ReactNode } from 'react';
import { ChipGroup } from '@/core/ui';
import type { Weekday } from '../types';
import { weekdayName } from './words';

const DAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 0];
type Choice = Weekday | -1;
/** Which weekday suits me. My partner's day is only ever offered, never expected. */
export function TideDayPicker({ value, onChange, theirs, partnerName, allowNone }: {
  value: Weekday | null | undefined; onChange(day: Weekday | null): void; theirs?: Weekday | null; partnerName?: string; allowNone?: boolean;
}): ReactNode {
  const same = typeof theirs === 'number' && partnerName ? theirs : null;
  const options: { value: Choice; label: string }[] = [
    ...(same === null ? [] : [{ value: same, label: `Same as ${partnerName}: ${weekdayName(same)}` }]),
    ...DAYS.filter((d) => d !== same).map((d) => ({ value: d, label: weekdayName(d) })),
    ...(allowNone ? [{ value: -1 as const, label: 'No day for now' }] : []),
  ];
  return (
    <ChipGroup<Choice> label="Which day suits you?" hint={same === null ? 'Any day works. You can change it later.' : 'Same day makes the reveal quicker. Any day works.'}
      options={options} value={value === null ? -1 : value} onChange={(v) => onChange(v === -1 ? null : v)} />
  );
}
