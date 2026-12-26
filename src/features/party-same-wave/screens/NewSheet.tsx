// Start a run: how many lines, when, and the house rule (spec 3.2). Dealing happens only on the button.
import { useState } from 'react';
import { useNav } from '@/core/nav';
import { Button, SegmentedControl, Sheet, Switch, toast } from '@/core/ui';
import type { useCreate } from '../hooks/useCreate';
import { usePartnerHere } from '../hooks/usePair';
import type { WaveSessions } from '../hooks/useWaveSessions';
import type { PerGiver } from '../logic/types';

const LINES = [{ value: '1', label: 'One each' }, { value: '2', label: 'Two each' }, { value: '3', label: 'Three each' }] as const;
const HOW = [{ value: 'async', label: 'Whenever' }, { value: 'live', label: 'Right now' }] as const;

export function NewSheet(p: { open: boolean; create: ReturnType<typeof useCreate>; sessions: WaveSessions }) {
  const nav = useNav();
  const { create, sessions } = p;
  const partnerHere = usePartnerHere(true);
  const [lines, setLines] = useState<'1' | '2' | '3'>('3');
  const [how, setHow] = useState<'async' | 'live'>('async');
  const [resting, setResting] = useState(false);
  const pace = partnerHere ? how : 'async';
  const close = (): void => nav.go('/', { replace: true });

  const start = async (): Promise<void> => {
    const open = sessions.resumeOf('buoy');
    if (open) { nav.go(`/s/${open.id}`, { replace: true }); return; }
    const r = await create.startBuoy(Number(lines) as PerGiver, pace);
    if (!r) return;
    if ('id' in r) { nav.go(`/s/${r.id}`, { replace: true }); return; }
    if (r.problem === 'empty') { setResting(true); return; }
    if (r.problem === 'full') { toast('Three are already floating.', { tone: 'warn' }); close(); return; }
    toast('The deck got tangled. Try again.', { tone: 'warn' });
  };

  return (
    <Sheet open={p.open} onClose={close} title="Start a run" footer={(
      <Button size="lg" block loading={create.busy === 'buoy' || create.pairs.status === 'loading'} onClick={() => void start()}>Start</Button>
    )}>
      <div className="flex flex-col gap-5 pb-2">
        <div>
          <p className="mb-2 text-sm font-bold text-ink-2">Lines</p>
          <SegmentedControl label="Lines" options={LINES} value={lines} onChange={setLines} />
        </div>
        {partnerHere ? (
          <div>
            <p className="mb-2 text-sm font-bold text-ink-2">How</p>
            <SegmentedControl label="How" options={HOW} value={pace} onChange={setHow} />
            <p className="mt-2 text-sm leading-snug text-ink-2">{pace === 'live' ? 'You watch each other decide, one line at a time.' : 'Clues first, markers after. Each of you in your own time.'}</p>
          </div>
        ) : null}
        <Switch label="Clues from our life" description="Every clue points at something the two of you share." value={create.ours}
          onChange={(v) => { create.setOurs(v).catch((err) => console.warn('[party-same-wave] house rule', err)); }} />
        {resting ? <p role="status" className="rounded-control bg-warn-soft px-3.5 py-2.5 font-semibold leading-snug">Those packs are resting. Switch one on in Packs.</p> : null}
      </div>
    </Sheet>
  );
}
