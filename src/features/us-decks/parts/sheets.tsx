// The kit's own controls in a sheet, for the moment a deck turns out to be closed or empty.
import type { ReactElement } from 'react';
import { Sheet } from '@/core/ui';
import { DepthDial, TopicSwitches } from '@/kits/us-prompt-kit';

export type Opened = 'topics' | 'depth' | null;

export function ConsentSheets({ open, onClose }: { open: Opened; onClose(): void }): ReactElement {
  return (
    <>
      <Sheet open={open === 'topics'} onClose={onClose} title="Topics"><TopicSwitches /></Sheet>
      <Sheet open={open === 'depth'} onClose={onClose} title="How deep?"><DepthDial /></Sheet>
    </>
  );
}
