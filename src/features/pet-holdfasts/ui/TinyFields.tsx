// My tiny version and my times a day: the two things in the garden that are only ever mine.
import type { ReactNode } from 'react';
import { Chip, Stepper, TextField } from '@/core/ui';
import { COPY } from '../content/copy';
import type { HoldfastTemplate } from '../content/templates';
import { PER_DAY_MAX, TINY_MAX } from '../logic/constants';

export function TinyField({ label, value, onChange, ideas }: { label: string; value: string; onChange(v: string): void; ideas?: HoldfastTemplate }): ReactNode {
  const offers = [ideas?.tiny, ideas?.tinyAlt].filter((t): t is string => t !== undefined && t !== value);
  return (
    <div className="flex flex-col gap-2">
      <TextField label={label} value={value} onChange={onChange} maxLength={TINY_MAX} placeholder={ideas?.tiny ?? COPY.tinyExample} hint={COPY.tinyHint} optional />
      {offers.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label={COPY.tinyIdeas}>
          {offers.map((t) => <Chip key={t} size="sm" onClick={() => onChange(t)}>{t}</Chip>)}
        </div>
      )}
    </div>
  );
}
export const PerDay = ({ value, onChange }: { value: number; onChange(v: number): void }): ReactNode =>
  <Stepper label={COPY.perDay} min={1} max={PER_DAY_MAX} value={value} onChange={onChange} />;
