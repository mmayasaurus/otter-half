// One round, seen from this phone: play-kit's session and sealed entries, the cards, my private notes and the
// set-aside marks, put together into what the screens need.
import { useEffect, useMemo } from 'react';
import { useCollection, useDoc, useMe, usePartner } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useResolved } from '@/kits/party-deck-kit';
import { useSealedAll, useSealedStep, useSession } from '@/kits/party-play-kit';
import type { SealedStep } from '@/kits/party-play-kit';
import { asideId, myId, quietly, setAside } from './commit';
import type { Pair, StepSource } from './commit';
import { cardArea, deckOf } from './decks';
import { membersInOrder, resolveRound } from './rules';
import type { RoundOutcome, ViewState } from './rules';
import { COLL, MAX_ROUND } from './types';
import type { KyAside, KyCard, KyConfig, KyDraft, KyEntry, KyMine, KyPick, KySession, KyStep, KySummary } from './types';

export interface RoundData extends StepSource {
  status: 'loading' | 'ready' | 'missing' | 'error';
  id: string;
  me: Member;
  partner: Member | null;
  pair: Pair;
  session?: KySession;
  family: 'me' | 'us';
  /** Steps still in play. */
  live: number[];
  /** Of `live`, the ones both sides of which this phone can read. */
  revealed: number[];
  drafts: Map<number, KyDraft>;
  view: ViewState;
  mine?: KyMine;
  /** Everything revealed so far. */
  outcome: RoundOutcome;
  /** Every live question is revealed. */
  complete: boolean;
  /** The partner has sealed at least one question of this round. */
  partnerTouched: boolean;
  partnerDone: boolean;
  withdraw: () => Promise<void>;
  markWatched: (steps?: number[]) => Promise<void>;
}

const NONE: readonly string[] = [];

export function usePair(): Pair & { mine: Member; partner: Member | null } {
  const mine = useMe();
  const partner = usePartner();
  return useMemo(() => {
    const members = membersInOrder(mine.id, partner?.id ?? '~');
    const names = members.map((m) => (m === mine.id ? mine.name : partner?.name ?? 'Your otter')) as [string, string];
    return { me: mine.id, members, names, mine, partner };
  }, [mine, partner]);
}

/** Is this a draft that answers its question completely? */
export function isWhole(d: KyDraft | undefined, family: 'me' | 'us'): boolean {
  if (!d) return false;
  if (d.answer === null) return true;
  return (d.answer.opt !== 'other' || Boolean(d.answer.text?.trim())) && (family === 'us' || d.prediction !== undefined);
}

export function useRound(id: string): RoundData {
  const pair = usePair();
  const { me, members, mine: member, partner } = pair;
  const view = useSession<KyConfig, KyStep, KySummary>(id);
  const { session } = view;
  const family = session?.config.family ?? 'me';
  const sealed = useSealedAll<KyPick, KyPick>(id);
  const { docs: asideDocs } = useCollection<KyAside>(COLL.aside);
  const { doc: myDoc, loading: myLoading } = useDoc<KyMine>(COLL.my, myId(id, me));
  const ids = useMemo(() => session?.steps.map((s) => s.cardId) ?? NONE, [session?.steps]);
  const resolved = useResolved(deckOf(family), ids);
  const mine = myDoc?.data;

  const data = useMemo<Omit<RoundData, 'status' | 'withdraw' | 'markWatched'>>(() => {
    const steps = session?.steps ?? [];
    const cards = steps.map((s, i): KyCard | undefined => {
      const d = resolved.cards[i];
      return d && d.source !== 'resting' && d.source !== 'wildcard' && d.id === s.cardId ? d.card : undefined;
    });
    const aside = new Set(asideDocs.map((d) => d.id));
    const live = steps.flatMap((_, i) => (aside.has(asideId(id, i)) || !cards[i] ? [] : [i]));
    const entries: Record<string, Map<number, KyEntry>> = {
      [me]: new Map(sealed.mine.map((e) => [e.step, e])),
      ...(partner ? { [partner.id]: new Map(sealed.partner.map((e) => [e.step, e])) } : {}),
    };
    const open = new Set(sealed.revealedSteps);
    const revealed = live.filter((i) => open.has(i));
    const drafts = new Map<number, KyDraft>(Object.entries(mine?.drafts ?? {}).flatMap(([k, box]) => (box?.[0] ? [[Number(k), box[0]]] : [])));
    const card = (step: number): KyCard | undefined => cards[step];
    const entry = (who: string, step: number): KyEntry | undefined => entries[who]?.get(step);
    const theirs = partner ? session?.sealed[partner.id] ?? [] : [];
    const watched = new Set([...(session?.watched[me] ?? []), ...(mine?.watched ?? [])]);
    return {
      id, me: member, partner, pair, session, family, live, revealed, drafts, mine, card, entry,
      view: {
        live, perStep: session?.reveal === 'per-step', sealedMine: new Set(session?.sealed[me] ?? []),
        drafted: new Set([...drafts].filter(([, d]) => isWhole(d, family)).map(([k]) => k)), revealed: open, watched,
      },
      outcome: resolveRound({ family, members, live: revealed, entry, area: (s) => cardArea(cards[s]!) }),
      complete: steps.length > 0 && live.every((i) => open.has(i)),
      partnerTouched: theirs.length > 0,
      partnerDone: steps.length > 0 && theirs.length === steps.length,
    };
  }, [session, resolved.cards, asideDocs, sealed, mine, id, me, member, members, pair, partner, family]);

  const gone = view.status === 'missing' || session?.status === 'archived';
  const status = gone ? 'missing' : resolved.status === 'error' ? 'error'
    : view.status === 'loading' || resolved.status === 'loading' || myLoading ? 'loading' : 'ready';
  return { ...data, status, withdraw: view.withdraw, markWatched: view.markWatched };
}

/** Handles for sealing every question of a round. A round never has more than seven, so the hooks can be counted out. */
export function useSeals(id: string): SealedStep<KyPick, KyPick>[] {
  const all: SealedStep<KyPick, KyPick>[] = [];
  // eslint-disable-next-line react-hooks/rules-of-hooks -- a constant number of calls
  for (let step = 0; step < MAX_ROUND; step++) all.push(useSealedStep<KyPick, KyPick>(id, step));
  return all;
}

/** A card dealt before a topic was fenced, or put away since, leaves the round on both phones without a word. */
export function useQuietAside(round: RoundData): void {
  const { session, status, id, view } = round;
  const deck = deckOf(round.family);
  const ids = useMemo(() => session?.steps.map((s) => s.cardId) ?? NONE, [session?.steps]);
  const { cards, status: cardStatus } = useResolved(deck, ids);
  const { docs, loading } = useCollection<KyAside>(COLL.aside);
  useEffect(() => {
    if (status !== 'ready' || cardStatus !== 'ready' || loading || !session) return;
    const known = new Set(docs.map((d) => d.id));
    session.steps.forEach((s, i) => {
      const c = cards[i];
      if (c?.source === 'resting' && !c.stale && !view.revealed.has(i) && !known.has(asideId(id, i))) quietly(setAside(id, i, s.cardId));
    });
  }, [status, cardStatus, loading, session, cards, docs, id, view.revealed]);
}
