import type { JSX } from 'react';
import { useStageLabels } from './labels';
import { NoteField } from './NoteField';
import type { BecauseInputProps } from './types';

/** One optional line of "because…". Never more than `max` code points, never a line break. */
export function BecauseInput(p: BecauseInputProps): JSX.Element {
  const labels = useStageLabels();
  return (
    <div data-stage="BecauseInput">
      <NoteField label={p.label ?? labels.note} value={p.value} onChange={p.onChange} max={p.max ?? 80} placeholder={p.placeholder} />
    </div>
  );
}
