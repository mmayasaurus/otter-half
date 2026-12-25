import { Bookmark } from 'lucide-react';
import { useDoc } from '@/core/sdk';
import { haptics, sfx } from '@/core/fx';
import { Chip } from '@/core/ui';
import { ANSWERS, setKeep } from '../data';
import type { Answer } from '../logic/plan';

/** My half of "Keep this". It never says what the other half is. */
export function KeepToggle({ docId, label, explain = true }: { docId: string; label?: string; explain?: boolean }) {
  const { data } = useDoc<Answer>(ANSWERS, docId);
  if (!data) return null;
  const on = data.keep === true;
  return (
    <div className="flex flex-col gap-1.5">
      {label ? <p className="text-[0.9375rem] font-semibold leading-snug">{label}</p> : null}
      <div>
        <Chip icon={Bookmark} selected={on} onClick={() => { haptics.tap(); if (!on) sfx.play('place', { volume: 0.5 }); void setKeep(docId, !on); }}>
          Keep this
        </Chip>
      </div>
      {explain ? <p className="text-sm leading-snug">Saved to Soundings only if you both keep it.</p> : null}
    </div>
  );
}
