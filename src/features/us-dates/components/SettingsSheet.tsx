// The few switches of this module (spec 9).
import { useState, type ReactElement } from 'react';
import { Radio, RotateCcw } from 'lucide-react';
import { confirmDialog, ListRow, Sheet, Stack, Switch, toast } from '@/core/ui';
import { ProfileSheet } from '@/kits/us-common-kit';
import { useDates } from '../context';

export async function startOver(reset: () => Promise<unknown> | void): Promise<void> {
  const sure = await confirmDialog({
    title: 'Start your swipes over?', body: 'Your own answers go back in the deck. Ideas you both said yes to stay in the pile.', confirmLabel: 'Start over', icon: '🃏',
  });
  if (!sure) return;
  await reset();
  toast('Freshly shuffled.', { icon: '🃏' });
}

export function SettingsSheet({ open, onClose }: { open: boolean; onClose(): void }): ReactElement {
  const { tellMatches, setTellMatches, feedTitles, setFeedTitles, bm, profile } = useDates();
  const [apart, setApart] = useState(false);
  return (
    <>
      <Sheet open={open} onClose={onClose} title="Date settings">
        <Stack gap={2}>
          <Switch label="Show me a little celebration for new matches" value={tellMatches} onChange={setTellMatches} />
          <Switch label="Name our dates in the feed" description="For both of you. Off: every new stamp starts as “off the feed”." value={feedTitles} onChange={setFeedTitles} />
          <div className="mt-2 overflow-hidden rounded-card border border-line">
            <ListRow leading={<Radio size={20} aria-hidden="true" />} title="We're apart right now" subtitle={profile.apartMode ? 'On: ideas that work from afar come first' : 'Off'} onClick={() => { onClose(); setApart(true); }} />
            <ListRow leading={<RotateCcw size={20} aria-hidden="true" />} title="Start my swipes over" subtitle="Your matches stay" onClick={() => { onClose(); void startOver(() => bm.resetMine()); }} />
          </div>
        </Stack>
      </Sheet>
      <ProfileSheet open={apart} onClose={() => setApart(false)} />
    </>
  );
}
