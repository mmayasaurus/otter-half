import { usePartner } from '@/core/sdk';
import { Button, Section, Sheet, Switch, toast } from '@/core/ui';
import { SafetyNote } from '@/kits/pet-calm-kit';
import { ShareDial, useShareDefault } from '@/kits/pet-cove-kit';
import type { ShareLevel } from '@/kits/pet-cove-kit';
import { COPY } from '../content/lines';
import { clearRecents, useSweepPrefs, useUiPrefs } from '../store';

export function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const partner = usePartner();
  const [share, setShare] = useShareDefault('calm');
  const [ui, setUi] = useUiPrefs();
  const [sweep, setSweep] = useSweepPrefs();
  const change = (level: ShareLevel) => {
    setShare(level).catch((error: unknown) => {
      console.error('[pet-calm] the share level was not saved', error);
      toast('That did not stick. Try once more.', { tone: 'warn' });
    });
  };
  return (
    <Sheet open={open} onClose={onClose} title="Settings">
      <div className="flex flex-col gap-5 pb-2">
        {partner && (
          <Section title="Who sees my calm time">
            <ShareDial category="calm" value={share} onChange={change} />
            <p className="mt-2 text-sm text-ink-2">{COPY.leeAlways}</p>
          </Section>
        )}
        <div className="flex flex-col gap-1">
          <Switch label="Keep In the Lee at the top" value={ui.leePinned} onChange={(leePinned) => setUi({ leePinned })} />
          <Switch label="Sense Sweep: three slow breaths first" value={sweep.intro} onChange={(intro) => setSweep({ intro })} />
        </div>
        <div className="flex flex-col items-start gap-2">
          <Button variant="secondary" size="sm" onClick={() => { setSweep({ lanes: [null, null, null, null, null] }); toast('Back to the usual five senses.'); }}>
            Reset my Sense Sweep swaps
          </Button>
          <Button variant="secondary" size="sm" onClick={() => { clearRecents(); toast('Recently used is empty.'); }}>
            Clear recently used
          </Button>
        </div>
        <p className="text-sm leading-snug text-ink-2">{COPY.cuesPointer}</p>
        <SafetyNote kind="general" />
      </div>
    </Sheet>
  );
}
