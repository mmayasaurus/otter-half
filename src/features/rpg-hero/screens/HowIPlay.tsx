import type { JSX } from 'react';
import { useNav } from '@/core/nav';
import { ListRow, Sheet, Switch } from '@/core/ui';
import { rpg, useRpgSettings } from '@/kits/rpg-save';
import { RpgUiSettings } from '@/kits/rpg-ui';
import { PLAY, say } from '../content/copy';
import { attempt, has } from '../saveReads';

/** My own habits only. What the two of us share lives on the map. */
export function HowIPlay({ open, onClose }: { open: boolean; onClose(): void }): JSX.Element {
  const nav = useNav();
  const { dontWaitForMe } = useRpgSettings();
  return (
    <Sheet open={open} onClose={onClose} title={say(PLAY.title)} tone="adventure">
      <div className="flex flex-col gap-4 pb-2">
        <Switch label={say(PLAY.dontWait)} description={say(PLAY.dontWaitHint)} value={dontWaitForMe} onChange={(on) => void attempt(() => rpg.setSettings({ dontWaitForMe: on }))} />
        <RpgUiSettings />
        {has('rpg-hub') && <ListRow title={say(PLAY.shared)} subtitle={say(PLAY.sharedHint)} onClick={() => nav.open('rpg-hub')} />}
      </div>
    </Sheet>
  );
}
