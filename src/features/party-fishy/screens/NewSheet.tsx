// Deal a round: how many, and how (spec 3.2). Dealing happens only on the button.
import { useState } from 'react';
import type { JSX } from 'react';
import { useNav } from '@/core/nav';
import { Button, SegmentedControl, Sheet } from '@/core/ui';
import { FACTS_PER_ROUND, QUICK_FACTS } from '../config';
import type { useCreate } from '../hooks/useCreate';
import type { FactsSessions } from '../hooks/useFactsSessions';
import { usePartnerHere } from '../hooks/usePair';
import { startedId } from '../parts/Away';

export function NewSheet(p: { open: boolean; create: ReturnType<typeof useCreate>; sessions: FactsSessions }): JSX.Element {
  const nav = useNav();
  const { create, sessions } = p;
  const partnerHere = usePartnerHere(true);
  const [count, setCount] = useState<'one' | 'five'>('five');
  const [how, setHow] = useState<'async' | 'live'>('async');
  const [resting, setResting] = useState(false);
  const pace = partnerHere ? how : 'async';
  const close = (): void => nav.go('/', { replace: true });

  const deal = async (): Promise<void> => {
    const open = sessions.resume[0];
    if (open) { nav.go(`/s/${open.session.id}`, { replace: true }); return; }
    const r = await create.startRound(count === 'one' ? QUICK_FACTS : FACTS_PER_ROUND, pace);
    if (r && 'problem' in r && r.problem === 'empty') { setResting(true); return; }
    const id = startedId(r);
    if (id) nav.go(`/s/${id}`, { replace: true });
    else if (r) close();
  };

  return (
    <Sheet open={p.open} onClose={close} title="Deal some fishy facts" footer={(
      <Button size="lg" block loading={create.busy === 'round' || create.deck.status === 'loading'} onClick={() => void deal()}>Deal</Button>
    )}>
      <div className="flex flex-col gap-5 pb-2">
        <div>
          <p className="mb-2 text-sm font-bold text-ink-2">How many</p>
          <SegmentedControl label="How many" options={[{ value: 'one', label: 'Just one' }, { value: 'five', label: 'Five' }] as const} value={count} onChange={setCount} />
        </div>
        <div>
          <p className="mb-2 text-sm font-bold text-ink-2">How</p>
          <SegmentedControl label="How" options={partnerHere ? [{ value: 'async', label: 'Whenever' }, { value: 'live', label: 'Right now' }] as const : [{ value: 'async', label: 'Whenever' }] as const} value={pace} onChange={setHow} />
          <p className="mt-2 text-sm text-ink-2">{pace === 'live' ? 'One fact at a time. Each one pops as soon as you are both in.' : 'Write all your fakes now. The rest happens whenever suits you both.'}</p>
        </div>
        {resting ? <p role="status" className="text-[0.9375rem] font-semibold">The facts are resting. Try again in a moment.</p> : null}
        {create.deck.status === 'error' ? (
          <div role="alert" className="flex items-center justify-between gap-3"><p className="text-[0.9375rem] font-semibold">The net got tangled. Try again.</p><Button variant="secondary" onClick={create.deck.retry}>Retry</Button></div>
        ) : null}
      </div>
    </Sheet>
  );
}
