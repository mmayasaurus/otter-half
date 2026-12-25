// "When did you two begin?" One field, and either of you may change it.
import { useState, type ReactElement } from 'react';
import { Button, confirmDialog, Sheet, Stack, TextField } from '@/core/ui';
import { useUs, type LocalDay } from '@/kits/us-common-kit';
import { COPY } from '../content/copy';
import { useSaveSince } from '../hooks';
import { earliestSince, sinceProblem } from '../since';

export function SinceSheet({ open, onClose }: { open: boolean; onClose(): void }): ReactElement {
  return (
    <Sheet open={open} onClose={onClose} title={COPY.since.title}>
      <SinceForm onDone={onClose} />
    </Sheet>
  );
}

/** Just the input, shared with setup. An unfinished date reads as '' and says nothing yet. */
export function SinceField({ value, onChange, today, hint }: { value: string; onChange(value: string): void; today: LocalDay; hint?: string }): ReactElement {
  const problem = sinceProblem(value, today);
  return (
    <TextField
      label={COPY.since.label}
      type="date"
      min={earliestSince(today)}
      max={today}
      value={value}
      onChange={onChange}
      hint={hint}
      error={problem && problem !== 'empty' ? COPY.since.problems[problem] : undefined}
    />
  );
}

function SinceForm({ onDone }: { onDone(): void }): ReactElement {
  const { profile, today } = useUs();
  const save = useSaveSince();
  const stored = profile.togetherSince ?? '';
  const [value, setValue] = useState<string>(stored);
  const clear = async (): Promise<void> => {
    const sure = await confirmDialog({ title: COPY.since.clearAsk, body: COPY.since.clearBody, confirmLabel: COPY.since.clear, danger: true });
    if (!sure) return;
    save(null);
    onDone();
  };
  return (
    <Stack gap={4} className="pb-2">
      <SinceField value={value} onChange={setValue} today={today} hint={COPY.since.helper} />
      <Button
        block
        disabled={value === stored || sinceProblem(value, today) !== null}
        onClick={() => {
          save(value);
          onDone();
        }}
      >
        Save
      </Button>
      {stored ? <Button block variant="ghost" onClick={() => void clear()}>{COPY.since.clear}</Button> : null}
    </Stack>
  );
}
