// How the drawing tools suit your hand. Yours only; saved as you change them (spec 3.11).
import type { ReactElement } from 'react';
import { SegmentedControl, Sheet } from '@/core/ui';
import { useBoard } from './context';

export function SettingsSheet({ open, onClose }: { open: boolean; onClose(): void }): ReactElement {
  const { prefs, setPrefs } = useBoard();
  return (
    <Sheet open={open} onClose={onClose} title="Drift Board settings">
      <div className="flex flex-col gap-6 pb-2">
        <div>
          <h3 className="mb-2 font-semibold text-ink">Toolbar side</h3>
          <SegmentedControl<'left' | 'right'>
            label="Toolbar side" value={prefs.hand} onChange={(hand) => setPrefs({ hand })}
            options={[{ value: 'left', label: 'Left-handed' }, { value: 'right', label: 'Right-handed' }]}
          />
          <p className="mt-1.5 text-sm text-ink-2">Puts Undo and the eraser where your other thumb rests.</p>
        </div>
        <div>
          <h3 className="mb-2 font-semibold text-ink">Line smoothing</h3>
          <SegmentedControl<0 | 1 | 2>
            label="Line smoothing" value={prefs.smooth} onChange={(smooth) => setPrefs({ smooth })}
            options={[{ value: 0, label: 'Off' }, { value: 1, label: 'Gentle' }, { value: 2, label: 'Strong' }]}
          />
          <p className="mt-1.5 text-sm text-ink-2">Strong steadies a wobbly line. Off follows your finger exactly.</p>
        </div>
      </div>
    </Sheet>
  );
}
