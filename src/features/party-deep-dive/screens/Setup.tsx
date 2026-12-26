import { useState } from 'react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useMe } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Button, SegmentedControl, Sheet, toast } from '@/core/ui';
import { useTonight } from '@/kits/party-deck-kit';
import { PartyError, useModuleSessions } from '@/kits/party-play-kit';
import { FilterChips } from '@/kits/party-stage-kit';
import { MODULE, startDive } from '../data';
import { useDecks } from '../hooks';
import { OURS_MIN } from '../logic/plan';
import type { Cap, Source } from '../logic/plan';
import { DepthChoice } from '../parts/DepthChoice';

type Len = 3 | 5 | 8;
const ABOUT: Record<Len, string> = { 3: 'about 10 min', 5: 'about 20 min', 8: 'about 35 min' };

export function Setup({ preset }: { preset: string | undefined }) {
  const nav = useNav();
  const me = useMe();
  const decks = useDecks();
  const { canBank } = useModuleSessions(MODULE);
  const { tonight, isSet, set, clear } = useTonight();
  const [length, setLength] = useState<Len>(preset === '3' ? 3 : preset === '8' ? 8 : 5);
  const [wantOurs, setWantOurs] = useState(preset === 'ours');
  const [lastPick, setLastPick] = useMySetting<Cap | null>('party-deep-dive.lastPick', null);
  const [chosen, setChosen] = useState<Cap | null>(null);
  const [busy, setBusy] = useState(false);
  const pick = chosen ?? lastPick;
  const hasOurs = decks.ours.length >= OURS_MIN;
  const source: Source = wantOurs && hasOurs ? 'ours' : 'deck';
  const ready = decks.deep.status === 'ready';

  const go = async (): Promise<void> => {
    if (pick === null || busy) return;
    setBusy(true);
    try {
      const sid = await startDive(decks, me, { length, source, pick, setting: isSet ? tonight.setting : 'apart' });
      sfx.play('splash');
      void setLastPick(pick);
      nav.go(`/s/${sid}`, { replace: true });
    } catch (err) {
      setBusy(false);
      if (err instanceof PartyError && err.code === 'bank-full') { nav.go('/', { replace: true }); return; }
      console.warn('[party-deep-dive] could not start a dive', err);
      toast("That didn't take. Try once more.");
    }
  };

  return (
    <Sheet open onClose={() => (preset === undefined ? nav.back() : nav.go('/', { replace: true }))} title="Start a dive"
      footer={(
        <div>
          <Button size="lg" block loading={busy} disabled={pick === null || !canBank || !ready} onClick={() => void go()}>Dive in</Button>
          {canBank ? null : <p className="mt-2 text-center text-sm leading-snug text-ink-2">Three dives are already floating. Open one to keep going.</p>}
        </div>
      )}>
      <div className="flex flex-col gap-5 pb-2">
        <div>
          <h3 className="mb-2 text-lg">How many cards?</h3>
          <SegmentedControl<Len> label="How many cards" value={length} onChange={setLength}
            options={[{ value: 3, label: '3' }, { value: 5, label: '5' }, { value: 8, label: '8' }]} />
          <p aria-live="polite" className="mt-1.5 text-center text-sm text-ink-2">{ABOUT[length]}</p>
        </div>
        {hasOurs ? (
          <div>
            <h3 className="mb-2 text-lg">From which pile?</h3>
            <SegmentedControl<Source> label="From which pile" value={source} onChange={(s) => setWantOurs(s === 'ours')}
              options={[{ value: 'deck', label: 'The deck' }, { value: 'ours', label: 'Ours' }]} />
          </div>
        ) : null}
        <div>
          <h3 className="mb-2 text-lg">Tonight you're</h3>
          <FilterChips<'together' | 'apart'> single options={[{ id: 'together', label: 'Together' }, { id: 'apart', label: 'Apart' }]}
            value={isSet ? [tonight.setting] : []} onChange={([v]) => void (v ? set({ setting: v }) : clear())} />
        </div>
        <DepthChoice value={pick} onChange={setChosen} length={length} />
      </div>
    </Sheet>
  );
}
