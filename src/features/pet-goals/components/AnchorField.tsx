// "After I … , I will …": hang the goal on something that happens anyway.
import type { ReactNode } from 'react';
import { Chip, TextField } from '@/core/ui';
import { ANCHOR_CUES } from '../content/copy';
import { GOAL_LIMITS, anchorSentence, tidy } from '../logic/schedule';

export function AnchorField({ cue, title, error, onChange }: { cue: string; title: string; error?: string; onChange(cue: string): void }): ReactNode {
  const chosen = tidy(cue).toLowerCase();
  const sentence = anchorSentence(cue, title);
  return (
    <div>
      <TextField label="After I" optional value={cue} onChange={onChange} placeholder="put the kettle on" maxLength={GOAL_LIMITS.cue} clearable error={error}
        hint={sentence ?? 'Hang it on something that happens anyway.'} />
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Moments to hang it on">
        {ANCHOR_CUES.map((c) => (
          <Chip key={c} size="sm" selected={c === chosen} onClick={() => onChange(c === chosen ? '' : c)}>{c}</Chip>
        ))}
      </div>
    </div>
  );
}
