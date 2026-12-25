// Standalone page for the Deck Kit (dev server only; never part of the app bundle). Runs on an in-memory Raft, so
// it needs no session. The switch at the top changes whose phone this is.
//   /src/kits/party-deck-kit/dev/demo.html                 everything
//   …/demo.html?only=comfort,packs&theme=dark&as=sage      some sections, a theme, the other phone
//   …/demo.html?only=ceremony                              straight into the ceremony
//   …/demo.html?live=1                                     the signed-in Raft instead (e2e.play.mjs uses it)
import { StrictMode, useEffect, useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { PREF, getPref } from '@/core/prefs';
import { Button, Card, Chip, Section, SegmentedControl, UiRoot } from '@/core/ui';
import {
  BottleEditor, ComfortPanel, DeckCompleteCeremony, DeckProgress, PackShelf, bottleSlot, surfacingDeck,
  useCustomCards, useDeck, useDeckTotals, useRaftFacts, useTonight, wildcardDeck,
} from '../index';
import { AsMember, PretendRaft, ROBIN, SAGE } from '../testing/stand-in';
import { DealtCard } from './DealtCard';
import { LiveTable } from './LiveTable';
import { demoDeck, slot } from './demoDeck';

const query = new URLSearchParams(window.location.search);
document.documentElement.dataset.theme = query.get('theme') ?? getPref<string>(PREF.theme, 'system');
const only = (query.get('only') ?? '').split(',').filter(Boolean);

const raft = new PretendRaft();

function Part({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  if (only.length > 0 && !only.includes(id)) return null;
  return <Section id={id} title={title}>{children}</Section>;
}

function Dealing() {
  const deck = useDeck(demoDeck);
  const wild = useDeck(wildcardDeck);
  const closers = useDeck(surfacingDeck);
  const { tonight, isSet, set, clear } = useTonight();
  const { facts } = useRaftFacts();
  const [ids, setIds] = useState<string[]>([]);
  const [extra, setExtra] = useState('');
  const deal = async (filter?: Parameters<typeof deck.deal>[1]) => setIds((await deck.deal(3, filter)).map((d) => d.id));
  return (
    <div className="flex flex-col gap-3">
      <SegmentedControl label="Tonight" options={[{ value: 'unset', label: 'Unset' }, { value: 'together', label: 'Together' }, { value: 'apart', label: 'Apart' }]}
        value={isSet ? tonight.setting : 'unset'} onChange={(v) => void (v === 'unset' ? clear() : set({ setting: v as 'together' | 'apart' }))} />
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void deal()} disabled={deck.status !== 'ready'}>Deal three</Button>
        <Button variant="secondary" onClick={() => void deal({ include: { ours: true } })}>Ours</Button>
        <Button variant="secondary" onClick={() => void deal({ include: { saved: true } })}>Saved</Button>
      </div>
      {ids.map((id) => <DealtCard key={id} id={id} />)}
      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" size="sm" onClick={() => void wild.deal(1).then(([d]) => setExtra(d && d.source !== 'resting' ? (d.card as { text: string }).text : ''))}>A wildcard</Button>
        <Button variant="ghost" size="sm" onClick={() => void closers.deal(1).then(([d]) => setExtra(d && d.source !== 'resting' ? d.card.text : ''))}>A closer</Button>
        {facts.home && <Chip>Shared home</Chip>}
      </div>
      {extra && <Card tone="cove"><p className="font-display text-lg">{extra}</p></Card>}
    </div>
  );
}

function Progress() {
  const totals = useDeckTotals();
  return (
    <div className="flex flex-col gap-3">
      <DeckProgress deck={demoDeck} />
      <DeckProgress deck={demoDeck} compact />
      <p className="text-sm text-ink-2">Finished {totals.decksCompleted}, ours {totals.ours}, written {totals.bottlesWritten}, waiting for me {totals.bottlesForMe}</p>
    </div>
  );
}

function Bottles() {
  const { mine, partnerWaiting, shared } = useCustomCards(demoDeck.def.id);
  return (
    <div className="flex flex-col gap-3">
      <Card><BottleEditor slot={slot} /></Card>
      <Card><BottleEditor slot={bottleSlot('party-rather.dilemmas')!} /></Card>
      <p className="text-sm text-ink-2">Mine {mine.length}, waiting from the other side {partnerWaiting}, readable {shared.length}</p>
    </div>
  );
}

function Ceremony() {
  const deck = useDeck(demoDeck);
  const [open, setOpen] = useState(false);
  const finish = async () => {
    for (let i = 0; i < 12; i++) await deck.deal(5, { include: { custom: true, wildcards: false } });
  };
  const ready = deck.status === 'ready';
  useEffect(() => {
    if (ready && only.includes('ceremony')) void finish().then(() => setOpen(true));
    // Once, when the page was opened for the ceremony alone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" onClick={() => void finish()} disabled={deck.status !== 'ready'}>Deal the whole deck</Button>
      <Button onClick={() => setOpen(true)}>Show the ceremony</Button>
      <span className="self-center text-sm text-ink-2">{deck.justCompletedCycle ? 'just completed' : 'not completed'}</span>
      {open && <DeckCompleteCeremony deck={demoDeck} onClose={() => setOpen(false)} />}
    </div>
  );
}

function Demo() {
  const [who, setWho] = useState(query.get('as') === 'sage' ? 'sage' : 'robin');
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (query.get('warm')) for (const m of [ROBIN, SAGE]) raft.set(m.id, 'warm', true);
    setReady(true);
  }, []);
  if (!ready) return null;
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-xl flex-col gap-7 p-4 pb-16">
      <header>
        <h1 className="mb-2 text-2xl">Deck Kit</h1>
        <SegmentedControl label="Whose phone" options={[{ value: 'robin', label: 'Robin' }, { value: 'sage', label: 'Sage' }]} value={who} onChange={setWho} />
      </header>
      <AsMember key={who} raft={raft} me={who === 'sage' ? SAGE : ROBIN} alone={query.get('alone') !== null}>
        <Part id="progress" title="Deck progress"><Progress /></Part>
        <Part id="deal" title="Dealing and the card menu"><Dealing /></Part>
        <Part id="packs" title="Pack shelf"><PackShelf deck={demoDeck} /></Part>
        <Part id="ceremony" title="Ceremony"><Ceremony /></Part>
        <Part id="bottles" title="Bottle editor"><Bottles /></Part>
        <Part id="comfort" title="Comfort panel"><ComfortPanel /></Part>
      </AsMember>
    </main>
  );
}

// A hot update runs this file again: keep the first root instead of making a second one on the same element.
const host = document.getElementById('root') as HTMLElement & { demoRoot?: Root };
host.demoRoot ??= createRoot(host);
host.demoRoot.render(<StrictMode>{query.get('live') ? <LiveTable /> : <Demo />}<UiRoot /></StrictMode>);
