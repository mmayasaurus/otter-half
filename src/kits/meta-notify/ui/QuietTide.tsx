// A private hush for an hour, four, or a day (spec 4.8). It ends at a clock time; there is never a countdown.
import { useState } from 'react';
import { Button, Sheet } from '@/core/ui';
import { useQuietTide } from '../store/hooks';
import { useKit } from '../store/KitContext';
import { t } from '../strings';
import { QuietArt } from './art';
import { quietLabel } from './parts';

const CHOICES = [[1, 'quiet.1'], [4, 'quiet.4'], [24, 'quiet.24']] as const;

export function QuietTideSheet({ open, onClose }: { open: boolean; onClose(): void }) {
  const { platform } = useKit();
  const { until, set } = useQuietTide();
  return (
    <Sheet open={open} onClose={onClose} title={t('quiet.title')} tone="cove">
      <div className="flex flex-col gap-3 pb-2">
        {until !== null && (
          <p className="flex items-center gap-3 rounded-card bg-cove-soft px-4 py-3 font-bold text-ink">
            <QuietArt size={28} className="shrink-0 text-cove" />
            {quietLabel(platform, until)}
          </p>
        )}
        {CHOICES.map(([hours, label]) => (
          <Button key={hours} block variant="secondary" onClick={() => {
            set(hours);
            onClose();
          }}
          >
            {t(label)}
          </Button>
        ))}
        {until !== null && (
          <Button block onClick={() => {
            set(null);
            onClose();
          }}
          >
            {t('quiet.end')}
          </Button>
        )}
        <p className="px-2 pt-1 text-center text-sm text-ink-2">{t('quiet.note')}</p>
      </div>
    </Sheet>
  );
}

/** "Quiet until 4:10 pm" while quiet tide is on; nothing otherwise. Tap for the sheet. */
export function QuietTideChip() {
  const { platform } = useKit();
  const { until } = useQuietTide();
  const [open, setOpen] = useState(false);
  if (until === null && !open) return null;
  return (
    <>
      {until !== null && (
        <button
          type="button" onClick={() => setOpen(true)}
          className="inline-flex min-h-11 items-center gap-2 rounded-pill bg-cove-soft px-4 text-sm font-bold text-ink"
        >
          <QuietArt size={20} className="text-cove" />
          {quietLabel(platform, until)}
        </button>
      )}
      <QuietTideSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
