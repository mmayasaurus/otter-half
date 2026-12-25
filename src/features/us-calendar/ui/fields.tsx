// Small labelled inputs shared by the editors.
import type { ReactElement } from 'react';
import { TextField } from '@/core/ui';
import { FIRST_DAY, LAST_DAY, type Clock, type LocalDay } from '../model';

export function DayField({ label, value, onChange, error, min = FIRST_DAY, id }: {
  label: string; value: LocalDay | ''; onChange(day: LocalDay | ''): void; error?: string; min?: LocalDay; id?: string;
}): ReactElement {
  return <TextField className="min-w-0 flex-1" type="date" id={id} label={label} value={value} min={min} max={LAST_DAY} error={error} onChange={onChange} />;
}

export function ClockField({ label, value, onChange, error, hint }: { label: string; value: Clock; onChange(c: Clock): void; error?: string; hint?: string }): ReactElement {
  // The phone's own picker can be emptied; the last time then stands.
  return <TextField className="min-w-0 flex-1" type="time" step={300} label={label} value={value} error={error} hint={hint} onChange={(v) => v && onChange(v.slice(0, 5))} />;
}
