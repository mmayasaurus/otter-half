import type { ReactNode } from 'react';
import { SegmentedControl, Sheet, Switch } from '@/core/ui';
import { usePartner } from '@/core/sdk';
import { COPY } from '../content/copy';
import { quietly } from '../data/actions';
import { useStoryPace, useTellPartner } from '../data/store';
import type { StoryPace } from '../types';

export function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }): ReactNode {
  const [pace, setPace] = useStoryPace();
  const [tell, setTell] = useTellPartner();
  const partner = usePartner();
  return (
    <Sheet open={open} onClose={onClose} title={COPY.settings}>
      <div className="flex flex-col gap-6 pb-2">
        <div>
          <p className="mb-2 font-bold text-ink">{COPY.paceLabel}</p>
          <SegmentedControl<StoryPace> label={COPY.paceLabel} value={pace} onChange={(v) => quietly(setPace(v))}
            options={[{ value: 'beats', label: COPY.paceBeats }, { value: 'all', label: COPY.paceAll }]} />
        </div>
        {partner && <Switch label={COPY.tellLabel} description={COPY.tellNote} value={tell} onChange={(v) => quietly(setTell(v))} />}
      </div>
    </Sheet>
  );
}
