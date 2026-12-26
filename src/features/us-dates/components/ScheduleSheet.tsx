// "When?" Pencil an idea in, with or without the Calendar, or move the day of one that is (spec 3.5, 4.6).
import { useState, type ReactElement } from 'react';
import { CalendarPlus, Pencil } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { Button, Chip, Sheet, Stack, TextField, toast } from '@/core/ui';
import { shortDay, weekdayName } from '../copy';
import { useDates } from '../context';
import { addDays, comingWeekendDay, isDay } from '../logic/dates';
import { calendarReady, movePlan, schedule } from '../store';
import type { Idea, LocalDay } from '../types';

export function ScheduleSheet({ idea, open, onClose, fromDraw, move }: {
  idea: Idea;
  open: boolean;
  onClose(): void;
  fromDraw?: string;
  /** an existing plan whose day changes */
  move?: { planId: string; day: LocalDay };
}): ReactElement {
  return (
    <Sheet open={open} onClose={onClose} title="When?" description={`${idea.emoji} ${idea.title}`}>
      <When idea={idea} onClose={onClose} fromDraw={fromDraw} move={move} />
    </Sheet>
  );
}

function When({ idea, onClose, fromDraw, move }: Omit<Parameters<typeof ScheduleSheet>[0], 'open'>): ReactElement {
  const { today } = useDates();
  const weekend = comingWeekendDay(today);
  const quick: [LocalDay, string][] = [[today, 'Tonight'], [addDays(today, 1), 'Tomorrow'], [weekend, `This ${weekdayName(weekend)}`]];
  const start = move && move.day >= today ? move.day : today;
  const [day, setDay] = useState<string>(start);
  const [picking, setPicking] = useState(!quick.some(([d]) => d === start));
  const ok = isDay(day) && day >= today;

  const save = (calendar: boolean): void => {
    if (!isDay(day) || day < today) return;
    sfx.play('place');
    haptics.light();
    onClose();
    if (move) {
      movePlan(move.planId, day);
      toast(`Moved to ${shortDay(day)}`, { icon: '✏️' });
      return;
    }
    schedule(idea, day, { fromDraw, calendar });
    if (!calendar) toast(`Pencilled in for ${shortDay(day)}`, { icon: '✏️' });
  };
  return (
    <Stack gap={4}>
      <div role="group" aria-label="When" className="flex flex-wrap gap-2">
        {quick.map(([d, label]) => (
          <Chip key={label} selected={!picking && day === d} onClick={() => { setPicking(false); setDay(d); }}>{label}</Chip>
        ))}
        <Chip selected={picking} onClick={() => setPicking(true)}>Pick a day</Chip>
      </div>
      {picking && (
        <TextField label="Which day?" type="date" min={today} value={day} onChange={setDay}
          error={ok ? undefined : 'Pick today or a day after it.'} />
      )}
      {move ? <Button block disabled={!ok} onClick={() => save(false)}>Move it</Button>
        : calendarReady() ? (
          <Stack gap={2}>
            <Button block icon={CalendarPlus} disabled={!ok} onClick={() => save(true)}>Put it on the Calendar</Button>
            <Button block variant="secondary" icon={Pencil} disabled={!ok} onClick={() => save(false)}>Just pencil it in here</Button>
          </Stack>
        ) : <Button block icon={Pencil} disabled={!ok} onClick={() => save(false)}>Pencil it in</Button>}
    </Stack>
  );
}
