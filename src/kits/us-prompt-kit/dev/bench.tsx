// The two-phone bench: real session, real deals. e2e.play.mjs drives it; the plain texts here are its probes.
import { useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { useSession } from '@/core/sdk';
import { day, useToday } from '@/core/services';
import { Button, Card, SegmentedControl } from '@/core/ui';
import type { DealOptions, DealRef, PackKind, SessionOptions } from '..';
import { DealNotice, DivePact, PromptCard, PromptSettings, dealOne, renderText, slotOf, useDeal, useDivePact, useReady } from '..';
import { isoWeekKey, weekday } from '../days';
import { weekPlan } from '../dealer';

type Mode = 'today' | 'custom' | 'home' | 'dive';
const host = { feature: 'us-prompt-kit', link: '/' };

/** The first day from `today` on which the custom lane opens for this couple. */
function customDay(spaceId: string, today: string): string {
  let at = today;
  for (let i = 0; i < 14; i += 1) {
    if (weekPlan(spaceId, isoWeekKey(at)).customDays.includes(weekday(at))) return at;
    at = day.add(at, 1);
  }
  return today;
}

export function Bench(): ReactElement {
  const session = useSession();
  if (!session.me || !session.space) return <p>Signed out</p>;
  const host = session.me.joinedAt <= (session.partner?.joinedAt ?? Infinity);
  return <SignedIn spaceId={session.space.id} me={session.me.name} partner={session.partner?.name ?? ''} deals={host} />;
}

function SignedIn({ spaceId, me, partner, deals }: { spaceId: string; me: string; partner: string; deals: boolean }): ReactElement {
  const today = useToday();
  const [mode, setMode] = useState<Mode>('today');
  const [n, setN] = useState(1);
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(false);
  const kind: PackKind = mode === 'home' || mode === 'dive' ? 'deck' : 'daily';
  const ready = useReady(kind);
  const ref: DealRef = { scope: `bench-${mode}`, day: mode === 'custom' ? customDay(spaceId, today) : today, n: String(n) };
  const pact = useDivePact(slotOf(ref), 'two-phones');
  const opts = useMemo<DealOptions | SessionOptions | null>(() => {
    if (!open || !ready) return null;
    // a session: only the first phone deals, the other one reads
    if (mode === 'dive') return deals ? { seed: `dive-${n}`, packs: ['deck-small-hours'], maxDepth: 4, minutes: 15, dive: pact.agreed } : null;
    const make = (seed: string): DealOptions => ({ seed, kind, maxDepth: 3, mix: { custom: mode === 'custom' } });
    if (mode !== 'home') return make(`${mode}-${n}`);
    for (let i = 0; i < 400; i += 1) if (dealOne(make(`home-${n}-${i}`))?.topics.includes('home')) return make(`home-${n}-${i}`);
    return make(`home-${n}`);
  }, [open, ready, kind, mode, n, deals, pact.agreed]);
  const deal = useDeal(open ? ref : null, opts);
  const card = deal.cards[0];
  return (
    <main className="mx-auto flex max-w-md flex-col gap-4 bg-bg p-4">
      <SegmentedControl label="Bench deal" value={mode} onChange={(m) => { setMode(m); setOpen(false); }} options={['today', 'custom', 'home', 'dive']} />
      {mode === 'dive' && <Card><DivePact slot={slotOf(ref)} mode="two-phones" minutes={15} /></Card>}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => setOpen(true)}>Open slot</Button>
        <Button size="sm" variant="secondary" onClick={() => { setN(n + 1); setOpen(false); }}>Next slot</Button>
        <Button size="sm" variant="secondary" disabled={!card} onClick={() => deal.hold(0)}>Hold</Button>
        <Button size="sm" variant="secondary" disabled={!card} onClick={() => deal.release(0)}>Release</Button>
        <Button size="sm" variant="secondary" onClick={() => setSettings(!settings)}>Settings</Button>
        {mode === 'dive' && <Button size="sm" variant="secondary" onClick={() => deal.surfaceFrom(0)}>Surface</Button>}
      </div>
      <p className="text-sm text-ink-2">slot {n} · <span data-testid="status">{deal.status}</span> · swaps {card?.swapsLeft ?? '-'} · topics [{card?.prompt.topics.join(' ')}] · {card?.source ?? 'none'} · {card?.held ? 'held' : 'free'}</p>
      <p className="oh-sr" data-testid="text">{card ? (card.veiled ? 'VEILED' : renderText(card.prompt.text, { me, partner })) : ''}</p>
      <p className="oh-sr" data-testid="id">{card?.prompt.id ?? ''}</p>
      <p className="oh-sr" data-testid="session">{deal.cards.map((c) => `${c.prompt.depth}:${c.prompt.id}`).join(' ')}</p>
      {card ? <PromptCard prompt={card} onSwap={() => deal.swap(0)} onRetire={() => deal.retire(0)} onUnveil={() => deal.unveil(0)} /> : open && <DealNotice deal={deal} />}
      {settings && <Card><PromptSettings host={host} /></Card>}
    </main>
  );
}
