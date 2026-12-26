// The kit on the real SDK: rounds are stored as documents holding only card ids, as every deck feature does.
import { useState } from 'react';
import { db, now, useCollection, useSession } from '@/core/sdk';
import { Button, Card, Section } from '@/core/ui';
import {
  BottleEditor, ComfortPanel, DeckCompleteCeremony, DeckProgress, PackShelf, useCustomCards, useDeck,
} from '../index';
import { DealtCard } from './DealtCard';
import { demoDeck, slot } from './demoDeck';

interface Round { ids: string[]; at: number }
const ROUNDS = 'party-deck-kit.demo-rounds';

export function LiveTable() {
  const { status, me } = useSession();
  if (status === 'loading') return <p data-oh-loading="" className="p-6">Loading…</p>;
  if (!me) return <p className="p-6">Sign in on this phone first.</p>;
  return <Table meId={me.id} />;
}

function Table({ meId }: { meId: string }) {
  const deck = useDeck(demoDeck);
  const { docs } = useCollection<Round>(ROUNDS);
  const { mine, partnerWaiting, shared } = useCustomCards(demoDeck.def.id);
  const [oursIds, setOursIds] = useState<string[]>([]);
  const [closed, setClosed] = useState(false);

  const deal = async (n: number) => {
    const dealt = await deck.deal(n, { include: { wildcards: false } });
    await db.add<Round>(ROUNDS, { ids: dealt.map((d) => d.id), at: now() });
  };
  const bottle = docs.flatMap((round) => round.data.ids).findLast((id) => id.startsWith('btl_'));
  // `data-left` is for the scenario, which has to know when the tide is about to turn. A game must never show it.
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 p-4 pb-16" data-testid="live" data-status={deck.status}
      data-seen={deck.seen} data-total={deck.total} data-cycle={deck.cycle} data-left={deck.remaining({ depth: [1, 3] })} data-ours={[...deck.hearts.ours].join(' ')}>
      <Section title="The deck">
        <DeckProgress deck={demoDeck} />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={() => void deal(5)} disabled={deck.status !== 'ready'}>Deal five</Button>
          <Button variant="secondary" onClick={() => void deck.deal(5, { include: { ours: true } }).then((d) => setOursIds(d.map((c) => c.id)))}>Deal from Ours</Button>
        </div>
      </Section>
      {oursIds.length > 0 && <Section title="From Ours" data-testid="ours">{oursIds.map((id) => <DealtCard key={id} id={id} />)}</Section>}
      {docs.map((round, i) => (
        <section key={round.id} data-round={i + 1} data-by={round.createdBy === meId ? 'me' : 'partner'} className="flex flex-col gap-3">
          <h2 className="text-lg">Round {i + 1}</h2>
          {round.data.ids.map((id) => <DealtCard key={id} id={id} />)}
        </section>
      ))}
      <Section title="Bottles">
        {bottle && <Button size="sm" variant="secondary" onClick={() => void deck.skip(bottle, { quiet: true })}>Pass on the bottle quietly</Button>}
        <p data-testid="waiting">{partnerWaiting === 1 ? '1 bottle' : `${partnerWaiting} bottles`} waiting</p>
        <p data-testid="readable">{[...mine, ...shared].map((c) => c.text).join(' | ')}</p>
        <Card><BottleEditor slot={slot} /></Card>
      </Section>
      <Section title="Packs"><PackShelf deck={demoDeck} /></Section>
      <ComfortPanel />
      {deck.justCompletedCycle && !closed && <DeckCompleteCeremony deck={demoDeck} onClose={() => setClosed(true)} />}
    </main>
  );
}
