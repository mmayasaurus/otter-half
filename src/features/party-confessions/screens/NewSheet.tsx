// A new stack: how many, how (spec 3.2). Dealing happens only on the button.
import { useEffect, useState } from 'react';
import { useNav } from '@/core/nav';
import { Button, SegmentedControl, Sheet } from '@/core/ui';
import { ONE_PHONE, QUICK_CARDS } from '../config';
import type { ConfSessions } from '../hooks/useConfSessions';
import { RESTING_LINE, fullStack, startedId } from '../hooks/useCreate';
import type { Create } from '../hooks/useCreate';
import { usePair, usePartnerHere } from '../hooks/usePair';
import { DECK_TITLES } from '../logic/types';
import type { DeckKey } from '../logic/types';

type How = 'async' | 'live' | 'one-phone';

export function NewSheet(p: { deck: DeckKey | null; create: Create; sessions: ConfSessions }) {
  const nav = useNav();
  const { create, sessions } = p;
  const { partner } = usePair();
  const partnerHere = usePartnerHere(true) && partner !== null;
  // Keeps its title while the sheet slides away.
  const [deck, setDeck] = useState<DeckKey>(p.deck ?? 'which');
  const [size, setSize] = useState<'three' | 'full'>('full');
  const [how, setHow] = useState<How>('async');
  const [resting, setResting] = useState(false);
  useEffect(() => { if (p.deck) { setDeck(p.deck); setSize('full'); setResting(false); } }, [p.deck]);
  const pace: How = how === 'live' && !partnerHere ? 'async' : how;
  const ways: { value: How; label: string }[] = [
    { value: 'async', label: 'Whenever' },
    ...(partnerHere ? [{ value: 'live' as const, label: 'Right now' }] : []),
    ...(ONE_PHONE && partner ? [{ value: 'one-phone' as const, label: 'One phone' }] : []),
  ];
  const deal = async (): Promise<void> => {
    const open = sessions.resumeOf(deck);
    if (open) { nav.go(`/s/${open.id}`, { replace: true }); return; }
    const r = await create.start(deck, size === 'three' ? QUICK_CARDS : fullStack(deck), pace);
    if (r && 'problem' in r && r.problem === 'empty') { setResting(true); return; }
    const id = startedId(r);
    if (id) nav.go(`/s/${id}`, { replace: true });
    else if (r && 'problem' in r && r.problem === 'full') nav.go('/', { replace: true });
  };

  return (
    <Sheet open={p.deck !== null} onClose={() => nav.go('/', { replace: true })} title={DECK_TITLES[deck]} footer={(
      <Button size="lg" block loading={create.busy !== null || create.decks[deck].status === 'loading'} onClick={() => void deal()}>Deal</Button>
    )}>
      <div className="flex flex-col gap-5 pb-2">
        <div>
          <p className="mb-2 text-sm font-bold text-ink-2">How many</p>
          <SegmentedControl label="How many" value={size} onChange={setSize}
            options={[{ value: 'three', label: 'Three' }, { value: 'full', label: deck === 'which' ? 'Ten' : 'Eight' }] as const} />
        </div>
        <div>
          <p className="mb-2 text-sm font-bold text-ink-2">How</p>
          {ways.length > 1 ? <SegmentedControl label="How" options={ways} value={pace} onChange={setHow} /> : null}
          <p className={ways.length > 1 ? 'mt-2 text-sm text-ink-2' : 'leading-snug'}>
            {pace === 'live' ? 'Each card pops as soon as you have both sealed it.' : 'Whenever suits you both. The stack pops once you have each sealed all of it.'}
          </p>
        </div>
        {resting ? <p role="status" className="font-semibold">{RESTING_LINE}</p> : null}
      </div>
    </Sheet>
  );
}
