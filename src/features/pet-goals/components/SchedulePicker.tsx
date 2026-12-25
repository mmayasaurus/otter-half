// How often, and in which part of the day.
import type { ReactNode } from 'react';
import { ChipGroup, Stack, Stepper, TextField } from '@/core/ui';
import { WEEKDAY_SHORT, WEEK_ORDER } from '../logic/dates';
import type { LocalDay } from '../logic/dates';
import { GOAL_LIMITS, KIND_LABELS, PARTS, PART_LABELS, SCHEDULE_KINDS } from '../logic/schedule';
import type { GoalDraft, GoalValidation } from '../logic/schedule';

export interface SchedulePickerProps {
  draft: GoalDraft;
  onChange(change: Partial<GoalDraft>): void;
  errors: GoalValidation['errors'];
  today: LocalDay;
}

export function SchedulePicker({ draft, onChange, errors, today }: SchedulePickerProps): ReactNode {
  return (
    <Stack gap={4}>
      <ChipGroup label="How often" options={SCHEDULE_KINDS.map((k) => ({ value: k, label: KIND_LABELS[k] }))} value={draft.kind} onChange={(kind) => onChange({ kind })} />
      {draft.kind === 'weekdays' && (
        <ChipGroup label="Which days" multiple options={WEEK_ORDER.map((d) => ({ value: d, label: WEEKDAY_SHORT[d] }))} value={draft.weekdays}
          onChange={(weekdays) => onChange({ weekdays })} error={errors.weekdays} />
      )}
      {draft.kind === 'times-per-week' && (
        <Stepper label="Times a week" {...GOAL_LIMITS.times} value={draft.times} onChange={(times) => onChange({ times })} hint="Any days you like. They need not be neighbours." />
      )}
      {draft.kind === 'every-n-days' && (
        <Stepper label="Days between" {...GOAL_LIMITS.everyN} value={draft.n} onChange={(n) => onChange({ n })} hint="Counted from the last time you did it." />
      )}
      {draft.kind === 'once' && (
        <TextField label="On a day" optional type="date" min={today} value={draft.date} onChange={(date) => onChange({ date })} error={errors.date} hint="Leave it empty and it waits on the tide until you do it." />
      )}
      {draft.kind !== 'anytime' && (
        <ChipGroup label="Part of day" options={PARTS.map((p) => ({ value: p, label: PART_LABELS[p] }))} value={draft.part} onChange={(part) => onChange({ part })} />
      )}
    </Stack>
  );
}
