import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Bookmark, ChevronLeft, ChevronRight, Heart } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now, useMe, useSpace } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Badge, Button, Card, Chip, EmptyState, IconButton, Screen, Tabs } from '@/core/ui';
import { CardMenu, eligible, needsMet, packActive, useComfort, useDeck, usePackToggles, useRaftFacts, useResolved, useTonight } from '@/kits/party-deck-kit';
import type { Card as DeckCard, DeckHandle } from '@/kits/party-deck-kit';
import { barnacle } from '@/kits/party-play-kit';
import { DepthBadge, FilterChips, HostLine, PromptCard } from '@/kits/party-stage-kit';
import { anyDeck, deepDeck } from '../deck';
import type { DiveCard } from '../deck';
import { findFrom, nextPlace, PONDER_START, ponderOrder, prevPlace } from '../logic/ponder';
import type { PonderPlace } from '../logic/ponder';

type Tab = 'browse' | 'hearted' | 'saved';
const DEPTHS = [{ id: '1', label: 'Splash' }, { id: '2', label: 'Wade' }, { id: '3', label: 'Swim' }, { id: '4', label: 'Dive' }] as const;
type DepthId = (typeof DEPTHS)[number]['id'];
const DAY_MS = 86_400_000;

export function Ponder() {
  const nav = useNav();
  const [tab, setTab] = useState<Tab>('browse');
  const deck = useDeck(deepDeck);
  return (
    <Screen title="Ponder" subtitle="A quiet browse. Nothing here uses up the deck." back={() => nav.back()}
      headerExtra={<Tabs<Tab> label="Ponder" fit value={tab} onChange={setTab}
        tabs={[{ value: 'browse', label: 'Browse' }, { value: 'hearted', label: 'Hearted' }, { value: 'saved', label: 'Saved' }]} />}>
      {deck.status === 'error'
        ? <EmptyState icon="🌿" title="The deck got tangled in kelp. Try again." action={<Button onClick={deck.retry}>Try again</Button>} />
        : tab === 'browse' ? <Browse deck={deck} />
          : <Pile key={tab} deck={deck} ids={tab === 'hearted' ? deck.hearts.mine : deck.saved} kind={tab} />}
    </Screen>
  );
}

/** Every card of the packs that are in play. The Warm file is asked for only when Warm is on for both. */
function usePool(): { cards: DeckCard<DiveCard>[] | null; ok: (depths: readonly number[]) => ReadonlySet<string> } {
  const { heatCap, myFences, myAvoids } = useComfort();
  const { on } = usePackToggles(anyDeck);
  const { tonight, isSet } = useTonight();
  const { facts } = useRaftFacts();
  const space = useSpace();
  const age = space ? Math.floor((now() - space.createdAt) / DAY_MS) : 0;
  const active = deepDeck.def.packs.filter((p) => packActive(p, { packsOn: on, bondLevel: 0, raftAgeDays: age, heatCap })).map((p) => p.id).join(' ');
  const [cards, setCards] = useState<DeckCard<DiveCard>[] | null>(null);
  useEffect(() => {
    let live = true;
    const packs = deepDeck.def.packs.filter((p) => active.split(' ').includes(p.id));
    Promise.all(packs.map((p) => p.load())).then((all) => { if (live) setCards(all.flat()); }, (err: unknown) => {
      console.warn('[party-deep-dive] a pack did not load', err);
      if (live) setCards((c) => c ?? []);
    });
    return () => { live = false; };
  }, [active]);

  const ids = useMemo(() => (cards ?? []).map((c) => c.id), [cards]);
  // Resolving uses nothing up, and leaves out whatever either of us keeps out, without saying whose wish it was.
  const { status, cards: dealt } = useResolved(deepDeck, ids);
  return useMemo(() => {
    const ctx = {
      tonight: isSet ? tonight : null, fences: myFences, heatCap, bondLevel: 0, raftAgeDays: age, packsOn: on, retiredIds: new Set<string>(),
      needsMet: needsMet({ tonight: isSet ? tonight : null, facts, raftAgeDays: age, avoided: myAvoids }),
    };
    const showable = dealt.flatMap((d) => (d.source === 'resting' || d.source === 'wildcard' ? [] : [d.card])).filter((c) => eligible(c, undefined, ctx));
    return {
      cards: cards && status === 'ready' ? cards : null,
      ok: (depths) => new Set(showable.filter((c) => depths.includes(c.depth)).map((c) => c.id)),
    };
  }, [cards, status, dealt, isSet, tonight, myFences, heatCap, age, on, facts, myAvoids]);
}

function Browse({ deck }: { deck: DeckHandle<DiveCard> }) {
  const me = useMe();
  const still = useReducedMotion();
  const [place, setPlace] = useMySetting<PonderPlace>('party-deep-dive.ponder', PONDER_START);
  const { cards, ok: okFor } = usePool();
  const ids = useMemo(() => (cards ?? []).map((c) => c.id), [cards]);
  const order = useMemo(() => ponderOrder(ids, me.id, place.shuffleN), [ids, me.id, place.shuffleN]);
  const ok = useMemo(() => okFor(place.depths), [okFor, place.depths]);
  const [dir, setDir] = useState<1 | -1>(1);
  const [moved, setMoved] = useState(false);
  const ahead = findFrom(order, ok, place.index, 1);
  const at = ahead >= 0 ? ahead : findFrom(order, ok, place.index, -1);
  const card = at >= 0 ? cards?.find((c) => c.id === order[at]) : undefined;
  const here = { ...place, index: Math.max(at, 0) };
  const before = prevPlace(order, ok, here);

  const move = (to: PonderPlace | null, way: 1 | -1): void => {
    if (!to) return;
    setDir(way);
    setMoved(way === 1);
    sfx.play('slide', { volume: 0.4 });
    haptics.tap();
    void setPlace(to);
  };
  const forward = (): void => move(nextPlace(order, ok, here), 1);
  const back = (): void => move(before, -1);

  return (
    <div className="flex flex-col gap-4">
      <FilterChips<DepthId> options={[...DEPTHS]} value={place.depths.map(String) as DepthId[]}
        onChange={(v) => void setPlace({ ...place, depths: v.map(Number) })} />
      {cards === null ? <div role="status" aria-label="Fetching the cards"><PromptCard text="" /></div> : !card ? (
        <EmptyState icon="🔭" title="Nothing matches those depths right now." />
      ) : (
        <>
          <motion.div key={`${place.shuffleN}.${card.id}`} data-ponder={card.id} drag={still ? false : 'x'} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.35} dragSnapToOrigin
            initial={still ? { opacity: 0 } : { opacity: 0, x: 60 * dir }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.22 }}
            onDragEnd={(_, i) => { if (i.offset.x < -70 || i.velocity.x < -500) forward(); else if (i.offset.x > 70 || i.velocity.x > 500) back(); }}>
            <PromptCard text={card.text} depth={card.depth} size="lg" actions={<CardMenu deck={anyDeck} cardId={card.id} onRetired={forward} />} />
          </motion.div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Marks deck={deck} id={card.id} />
          </div>
          <div className="flex gap-3">
            <Button variant="secondary" size="lg" className="flex-1" icon={<ChevronLeft aria-hidden="true" />} disabled={!before} onClick={back}>Back</Button>
            <Button size="lg" className="flex-1" iconRight={<ChevronRight aria-hidden="true" />} onClick={forward}>Next</Button>
          </div>
          {/* The host keeps to the shallows: never a word beside a Swim or Dive card. */}
          {card.depth <= 2 ? <HostLine text={barnacle.line(moved ? 'skip' : 'welcome', `${place.shuffleN}:${card.id}`)} /> : null}
        </>
      )}
    </div>
  );
}

function Marks({ deck, id }: { deck: DeckHandle<DiveCard>; id: string }) {
  const hearted = deck.hearts.mine.has(id);
  const saved = deck.saved.has(id);
  return (
    <>
      <Chip icon={Heart} selected={hearted} onClick={() => { haptics.light(); if (!hearted) sfx.play('pop'); void deck.heart(id, !hearted); }}>{hearted ? 'Hearted' : 'Heart'}</Chip>
      <Chip icon={Bookmark} selected={saved} onClick={() => { haptics.tap(); void deck.saveForLater(id, !saved); }}>{saved ? 'Saved for later' : 'Save for later'}</Chip>
    </>
  );
}

function Pile({ deck, ids, kind }: { deck: DeckHandle<DiveCard>; ids: ReadonlySet<string>; kind: 'hearted' | 'saved' }) {
  const list = useMemo(() => [...ids], [ids]);
  const { status, cards } = useResolved(deepDeck, list);
  const shown = cards.flatMap((c) => (c.source === 'resting' || c.source === 'wildcard' ? [] : [c]));
  if (status === 'loading') return <div role="status" aria-label="Fetching the cards"><PromptCard text="" /></div>;
  if (shown.length === 0) {
    return kind === 'hearted'
      ? <EmptyState icon="🤍" title="Heart a card and it waits here." body="When you both heart one, it joins Ours." />
      : <EmptyState icon="🔖" title="Cards you save for later land here." />;
  }
  return (
    <ul className="flex flex-col gap-3">
      {shown.map((c) => (
        <Card key={c.id} as="li" className="dd-lazy">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <DepthBadge depth={c.card.depth} />
              {kind === 'hearted' && deck.hearts.ours.has(c.id) ? <Badge tone="shell" icon={Heart}>ours</Badge> : null}
            </span>
            {kind === 'hearted'
              ? <IconButton label="Take my heart back" icon={<Heart aria-hidden="true" fill="currentColor" />} onClick={() => void deck.heart(c.id, false)} />
              : <Button size="sm" variant="ghost" onClick={() => void deck.saveForLater(c.id, false)}>Unsave</Button>}
          </div>
          <p className="mt-2 font-display text-lg font-semibold leading-snug">{c.card.text}</p>
        </Card>
      ))}
    </ul>
  );
}
