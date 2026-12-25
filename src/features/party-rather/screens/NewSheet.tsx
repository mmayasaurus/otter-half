// Deal a set: tone, how many, how (spec 3.2). Dealing happens only on the button.
import { useState } from 'react';
import { useNav } from '@/core/nav';
import { Button, SegmentedControl, Sheet, toast } from '@/core/ui';
import { usePackToggles } from '@/kits/party-deck-kit';
import { FilterChips } from '@/kits/party-stage-kit';
import { ONE_PHONE, QUICK_CARDS, SESSION_CARDS } from '../config';
import { dilemmaDeck } from '../deck';
import type { useCreate } from '../hooks/useCreate';
import { usePartnerHere } from '../hooks/usePair';
import type { RatherSessions } from '../hooks/useRatherSessions';
import { TONES, TONE_LABELS } from '../logic/types';
import type { Tone } from '../logic/types';

type How = 'async' | 'live' | 'one-phone';

export function NewSheet(p: { open: boolean; create: ReturnType<typeof useCreate>; sessions: RatherSessions }) {
  const nav = useNav();
  const { create, sessions } = p;
  const { on } = usePackToggles(dilemmaDeck);
  const offered = TONES.filter((t) => on.has(t));
  const partnerHere = usePartnerHere(true);
  const [tones, setTones] = useState<Tone[]>([...TONES]);
  const [count, setCount] = useState<'one' | 'seven'>('seven');
  const [how, setHow] = useState<How>('async');
  const [resting, setResting] = useState(false);
  const chosen = offered.filter((t) => tones.includes(t));
  const value = chosen.length ? chosen : offered;
  const pace: How = how === 'live' && !partnerHere ? 'async' : how;
  const ways: { value: How; label: string }[] = [
    { value: 'async', label: 'Whenever' },
    ...(partnerHere ? [{ value: 'live' as const, label: 'Right now' }] : []),
    ...(ONE_PHONE ? [{ value: 'one-phone' as const, label: 'One phone' }] : []),
  ];
  const close = (): void => nav.go('/', { replace: true });

  const deal = async (): Promise<void> => {
    const open = sessions.resumeOf('dilemmas');
    if (open) { nav.go(`/s/${open.id}`, { replace: true }); return; }
    const r = await create.startDilemmas({ count: count === 'one' ? QUICK_CARDS : SESSION_CARDS, tones: value, pace });
    if (!r) return;
    if ('id' in r) { nav.go(`/s/${r.id}`, { replace: true }); return; }
    if (r.problem === 'empty') { setResting(true); setTones([...TONES]); return; }
    if (r.problem === 'full') { toast('Three are already floating.', { tone: 'warn' }); close(); return; }
    toast('The deck got tangled. Try again.', { tone: 'warn' });
  };

  return (
    <Sheet open={p.open} onClose={close} title="Deal some dilemmas" footer={(
      <Button size="lg" block loading={create.busy === 'dilemmas' || create.deck.status === 'loading'} onClick={() => void deal()}>Deal</Button>
    )}>
      <div className="flex flex-col gap-5 pb-2">
        <div role="group" aria-label="Tone">
          <p className="mb-2 text-sm font-bold text-ink-2">Tone</p>
          <FilterChips<Tone> options={offered.map((t) => ({ id: t, label: TONE_LABELS[t] }))} value={value}
            onChange={(next) => { if (next.length) { setTones(next); setResting(false); } }} />
          {resting ? <p role="status" className="mt-2 text-[0.9375rem] font-semibold text-ink">Those tones are resting. Try all four.</p> : null}
        </div>
        <div>
          <p className="mb-2 text-sm font-bold text-ink-2">How many</p>
          <SegmentedControl label="How many" options={[{ value: 'one', label: 'Just one' }, { value: 'seven', label: 'Seven' }] as const} value={count} onChange={setCount} />
        </div>
        {ways.length > 1 ? (
          <div>
            <p className="mb-2 text-sm font-bold text-ink-2">How</p>
            <SegmentedControl label="How" options={ways} value={pace} onChange={setHow} />
            <p className="mt-2 text-sm text-ink-2">{pace === 'live' ? 'Each card pops as soon as you have both sealed it.' : 'Seal the whole set now. It pops once you have both sealed yours.'}</p>
          </div>
        ) : null}
      </div>
    </Sheet>
  );
}
