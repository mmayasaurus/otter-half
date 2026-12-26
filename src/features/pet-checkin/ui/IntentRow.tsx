// "One thing for today?" on the first Fluff-Up of a day (spec 4.11).
import type { ReactNode } from 'react';
import { haptics } from '@/core/fx';
import { Chip } from '@/core/ui';
import { INTENTS } from '../content/intents';

export function IntentRow({ value, onChange }: { value: string | undefined; onChange(next: string | undefined): void }): ReactNode {
  return (
    <div>
      <p className="mb-2 font-bold text-ink">One thing for today? <span className="text-sm font-semibold text-ink-3">optional</span></p>
      <div role="group" aria-label="One thing for today" className="flex flex-wrap gap-2">
        {INTENTS.map((i) => (
          <Chip key={i.id} icon={i.icon} selected={value === i.id} onClick={() => { haptics.light(); onChange(value === i.id ? undefined : i.id); }}>{i.label}</Chip>
        ))}
      </div>
    </div>
  );
}
