import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { BottleWine, ChevronRight, HeartHandshake, Layers, NotebookText, SlidersHorizontal, Telescope } from 'lucide-react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { now, useCollection, useMe, usePartner } from '@/core/sdk';
import { day } from '@/core/services';
import { Button, Card, EmptyState, IconButton, PartnerGate, Screen, Skeleton } from '@/core/ui';
import type { IconLike } from '@/core/ui';
import { DeckCompleteCeremony, DeckProgress, useCustomCards, useDeck } from '@/kits/party-deck-kit';
import { barnacle, useModuleSessions } from '@/kits/party-play-kit';
import type { PartySession } from '@/kits/party-play-kit';
import { HostLine, SealedBubble } from '@/kits/party-stage-kit';
import type { BubbleState } from '@/kits/party-stage-kit';
import { byMember, MODULE, PICKS, PLANS } from '../data';
import { anyDeck, DECK_ID, deepDeck } from '../deck';
import { useOurs } from '../hooks';
import type { Cfg, Plan } from '../logic/plan';
import { canGoOn, viewOf } from '../logic/view';
import { ComfortSheet } from '../parts/ComfortSheet';
import { DepthScene } from '../parts/DepthScene';
import { bubbles } from '../strings';

const WRAP_UP_MS = 30 * 24 * 3_600_000;

interface WaitingRow { id: string; state: BubbleState; count: number; title: string; more?: string }

/** What is waiting, reveals first. One row per dive. */
function useWaiting(): { rows: WaitingRow[]; loading: boolean; canBank: boolean } {
  const me = useMe();
  const partner = usePartner();
  const lists = useModuleSessions(MODULE);
  const { docs: plans, loading } = useCollection<Plan>(PLANS);
  const { docs: picks } = useCollection(PICKS);
  return useMemo(() => {
    const rows: WaitingRow[] = [];
    const taken = new Set<string>();
    const planOf = new Map(plans.filter((d) => d.data).map((d) => [d.id, d.data]));
    const sealed = (s: PartySession, who: string | undefined): number[] => (who ? s.sealed[who] ?? [] : []);
    const add = (s: PartySession, row: Omit<WaitingRow, 'id'>): void => {
      if (taken.has(s.id)) return;
      taken.add(s.id);
      rows.push({ id: s.id, ...row });
    };
    const lengthOf = (s: PartySession): number => (s.config as Cfg).length;
    for (const s of lists.toReveal) {
      const n = s.revealedSteps.filter((i) => !(s.watched[me.id] ?? []).includes(i)).length;
      add(s, { state: 'both', count: n, title: `Answers have surfaced. ${n} to open.` });
    }
    for (const s of lists.forMe) {
      const n = sealed(s, partner?.id).filter((i) => !sealed(s, me.id).includes(i)).length;
      add(s, { state: 'theirs', count: n, title: `${bubbles(n)} waiting in a ${lengthOf(s)}-card dive.` });
    }
    for (const s of lists.mineWaiting) {
      const n = sealed(s, me.id).filter((i) => !sealed(s, partner?.id).includes(i)).length;
      const plan = planOf.get(s.id);
      const more = plan !== undefined && canGoOn(viewOf({
        plan, me: me.id, havePick: picks.some((d) => d.id === byMember(s.id, me.id)), sealedMine: sealed(s, me.id),
        sealedTheirs: sealed(s, partner?.id), mine: {}, theirs: {}, online: true,
      }));
      add(s, { state: 'mine', count: n, title: n === 1 ? 'Your bubble is sealed.' : `Your ${n} bubbles are sealed.`, ...(more ? { more: 'More cards are ready for you.' } : {}) });
    }
    for (const s of lists.resumable) add(s, { state: 'empty', count: 0, title: `A ${lengthOf(s)}-card dive, ready when you are.` });
    // Closed the app between the last reveal and the Summary: the way back to it.
    for (const d of plans) {
      const p = d.data;
      if (!p || p.arc === 'connect' || taken.has(d.id) || p.closed?.[me.id] || now() - d.updatedAt > WRAP_UP_MS) continue;
      if (Object.keys(p.seen?.[me.id] ?? {}).length < p.length) continue;
      rows.push({ id: d.id, state: 'both', count: 0, title: 'Back at the surface. One last look.' });
    }
    return { rows, loading, canBank: lists.canBank };
  }, [lists, plans, picks, loading, me.id, partner?.id]);
}

export function Home({ behind = false }: { behind?: boolean }) {
  const nav = useNav();
  const partner = usePartner();
  const deck = useDeck(deepDeck);
  const { rows, loading, canBank } = useWaiting();
  const { cards: ours } = useOurs();
  const bottles = useCustomCards(DECK_ID);
  const [comfort, setComfort] = useState(false);
  const adrift = bottles.mine.filter((c) => c.dealtAt === undefined).length;

  return (
    <Screen title="Deep Dive" subtitle="Go deeper only together. Always come up light."
      actions={<IconButton label="Comfort settings" icon={SlidersHorizontal} onClick={() => setComfort(true)} />}>
      <div className="flex flex-col gap-5">
        {deck.status === 'error'
          ? <EmptyState compact icon="🌿" title="The deck got tangled in kelp. Try again." action={<Button onClick={deck.retry}>Try again</Button>} />
          : <DepthScene />}

        {rows.length ? (
          <ul aria-label="Waiting for you" className="flex flex-col gap-2">
            {rows.map((r) => (
              <li key={r.id}>
                <Card padded="sm" onClick={() => { sfx.play('tap'); nav.go(`/s/${r.id}`); }} data-waiting={r.state}>
                  <span className="flex min-h-12 items-center gap-3 text-left">
                    <SealedBubble state={r.state} who={partner ?? undefined} count={r.count} size="sm" label="" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold leading-snug">{r.title}</span>
                      {r.more ? <span className="block text-sm leading-snug text-ink-2">{r.more}</span> : null}
                    </span>
                    <ChevronRight aria-hidden="true" size={20} className="flex-none text-ink-3" />
                  </span>
                </Card>
              </li>
            ))}
          </ul>
        ) : loading ? <Skeleton height={64} className="rounded-card" /> : null}

        <PartnerGate title="Dives take two" body="Until your partner is aboard you can browse the cards and write a few of your own.">
          <div>
            <Button block size="lg" disabled={!canBank} onClick={() => nav.go('/new')}>Start a dive</Button>
            {canBank ? null : <p className="mt-2 text-center text-sm leading-snug text-ink-2">Three dives are already floating. Open one to keep going.</p>}
          </div>
        </PartnerGate>

        <div className="grid grid-cols-2 gap-3">
          <Tile icon={<Telescope aria-hidden="true" />} title="Ponder" onClick={() => nav.go('/ponder')}>Browse alone. Heart the good ones.</Tile>
          <Tile icon={<HeartHandshake aria-hidden="true" />} title="Ours" onClick={() => nav.go('/ours')}>
            {ours.length >= 3 ? `${ours.length} cards you both hearted.` : 'Hearts you both give gather here.'}
          </Tile>
          <Tile icon={<NotebookText aria-hidden="true" />} title="Soundings" onClick={() => nav.go('/soundings')}>What you've said down here.</Tile>
          <Tile icon={<BottleWine aria-hidden="true" />} title="Bottles" onClick={() => nav.go('/bottles')}>
            Write a card for them.
            {adrift ? <span className="mt-1 block">{adrift} of yours adrift</span> : null}
            {bottles.partnerWaiting > 0 && partner ? <span className="mt-1 block">{bottles.partnerWaiting} from {partner.name} out there somewhere.</span> : null}
          </Tile>
        </div>

        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1"><DeckProgress deck={anyDeck} compact /></div>
          <Button variant="ghost" size="sm" icon={<Layers aria-hidden="true" />} onClick={() => nav.go('/packs')}>Packs</Button>
        </div>
        <HostLine text={barnacle.line('welcome', day.today())} />
      </div>
      <ComfortSheet open={comfort} onClose={() => setComfort(false)} />
      <Ceremony hidden={behind} />
    </Screen>
  );
}

/** The kit keeps `justCompletedCycle` up until this member closes it. */
function Ceremony({ hidden }: { hidden: boolean }) {
  const { justCompletedCycle } = useDeck(deepDeck);
  const [closed, setClosed] = useState(false);
  if (hidden || closed || !justCompletedCycle) return null;
  return <DeckCompleteCeremony deck={anyDeck} onClose={() => setClosed(true)} />;
}

function Tile({ icon, title, onClick, children }: { icon: IconLike; title: string; onClick: () => void; children: ReactNode }) {
  return (
    <Card onClick={onClick} className="h-full">
      <span className="flex h-full flex-col items-start gap-1.5 text-left">
        <span aria-hidden="true" className="text-tone">{icon as ReactNode}</span>
        <span className="font-display text-lg font-semibold leading-tight">{title}</span>
        <span className="text-sm leading-snug text-ink-2">{children}</span>
      </span>
    </Card>
  );
}
