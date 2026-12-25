// "Pick a day": the same as dragging an idea onto the grid, without the dragging (spec 3.5).
import { useEffect, useState, type ReactElement } from 'react';
import { Sheet } from '@/core/ui';
import type { LocalDay } from '../model';
import { useCalendar } from '../data/hooks';
import { MonthGrid } from './MonthGrid';

export function PickDaySheet({ open, title, onClose, onPick }: { open: boolean; title: string; onClose(): void; onPick(day: LocalDay): void }): ReactElement {
  const { today } = useCalendar();
  const [month, setMonth] = useState(today);
  useEffect(() => {
    if (open) setMonth(today);
  }, [open, today]);
  return (
    <Sheet open={open} onClose={onClose} title="Pick a day" description={title}>
      <MonthGrid picker month={month} selected={null} onMonth={setMonth} onSelect={onPick} />
    </Sheet>
  );
}
