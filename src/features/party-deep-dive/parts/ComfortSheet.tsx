import { useMySetting } from '@/core/services';
import { Section, Sheet, Switch } from '@/core/ui';
import { ComfortPanel } from '@/kits/party-deck-kit';

export interface Prefs { dimOnTalk: boolean }

export function usePrefs(): [Prefs, (p: Prefs) => Promise<void>] {
  return useMySetting<Prefs>('party-deep-dive.prefs', { dimOnTalk: true });
}

export function ComfortSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [prefs, setPrefs] = usePrefs();
  return (
    <Sheet open={open} onClose={onClose} title="Comfort settings">
      <div className="flex flex-col gap-6 pb-2">
        <ComfortPanel />
        <Section title="On this screen">
          <Switch label="Dim the screen for “we're talking”" description="The dive steps back while you two talk." value={prefs.dimOnTalk}
            onChange={(dimOnTalk) => void setPrefs({ ...prefs, dimOnTalk })} />
        </Section>
      </div>
    </Sheet>
  );
}
