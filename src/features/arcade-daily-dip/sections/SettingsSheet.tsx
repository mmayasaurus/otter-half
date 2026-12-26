import { usePartner } from '@/core/sdk';
import { SegmentedControl, Sheet, Switch, toast } from '@/core/ui';
import { useOpenTogether, useRevealStyle } from '../hooks/useDipSettings';
import type { RevealStyle } from '../hooks/useDipSettings';

const HOW = [
  'One dip each per day, in the same pool.',
  'Your score stays under its shell until you have both dipped, or until the day ends.',
  'When you both dip, the pool leaves you a Pearl and your beach gets a shell.',
  'Each pool is open for its own day only. Days without a dip are never shown.',
];

export function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const partner = usePartner();
  const [style, setStyle] = useRevealStyle();
  const [together, setTogether] = useOpenTogether();
  const save = (job: Promise<void>): void => {
    job.catch(() => toast('That setting did not save. Try again in a moment.'));
  };
  return (
    <Sheet open={open} onClose={onClose} title="Dip settings">
      <div className="flex flex-col gap-6 pb-2">
        <div>
          <h3 className="mb-2 font-bold text-ink">Reveal style</h3>
          <SegmentedControl<RevealStyle>
            label="Reveal style" value={style} onChange={(v) => save(setStyle(v))}
            options={[{ value: 'full', label: 'Full' }, { value: 'quick', label: 'Quick' }]}
          />
          <p className="mt-2 text-sm text-ink-2">Quick skips the count-up and shows the result at once.</p>
        </div>
        <Switch
          label="Open together" value={together} onChange={(v) => save(setTogether(v))}
          description={`When ${partner?.name ?? 'your partner'} opens the shells while you are both here, open mine too.`}
        />
        <div>
          <h3 className="mb-2 font-bold text-ink">How the Dip works</h3>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-ink-2">
            {HOW.map((line) => <li key={line}>{line}</li>)}
          </ul>
        </div>
      </div>
    </Sheet>
  );
}
