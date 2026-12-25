// Dealing a round and creating its session: from the lobby, from a quick-start link, and from an evening playlist.
import { useCallback, useMemo, useRef, useState } from 'react';
import { toast } from '@/core/ui';
import { usePresence } from '@/core/sdk';
import { useMutualOptIn } from '@/core/services';
import { link } from '@/core/nav';
import { useDeck } from '@/kits/party-deck-kit';
import type { DealFilter, Dealt, DeckHandle } from '@/kits/party-deck-kit';
import { PartyError, createSession, ensureHandoffSession, notifyPartner } from '@/kits/party-play-kit';
import type { NewSession, PartyLaunch } from '@/kits/party-play-kit';
import { quietly } from './commit';
import { meDeck, usDeck } from './decks';
import { arrangeSteps, clampLength } from './rules';
import { LAUNCH_LENGTH, MIN_ROUND, MODULE_ID } from './types';
import type { KyConfig, KyMode, KyQuestion, KyStep } from './types';

export const SWIM_KEY = 'party-know-you.swim';
/** 'dry' = the deck has fewer than two questions left for tonight. */
export type StartResult = { id: string } | 'dry' | 'full' | null;

type Made = Omit<NewSession<KyConfig, KyStep>, 'id' | 'launch'>;
class DryDeck extends Error {}

const isCard = (d: Dealt<KyQuestion>): d is Extract<Dealt<KyQuestion>, { card: { family: string } }> =>
  d.source !== 'wildcard' && d.source !== 'resting';

async function deal(deck: DeckHandle<KyQuestion>, n: number, swim: boolean, extra: DealFilter | undefined): Promise<KyStep[]> {
  const [lo, hi] = extra?.depth ?? [1, 3];
  const include = { ...extra?.include, wildcards: false };
  const light: DealFilter = { ...extra, depth: [Math.min(lo, 2) as 1 | 2, Math.min(hi, 2) as 1 | 2], include: { custom: true, ...include } };
  const deep: DealFilter = { ...extra, depth: [3, 3], include: { ...include, custom: false } };
  const wantSwim = swim && hi >= 3 && n >= 4 && deck.remaining(deep) > 0;
  const dealt = await deck.deal(wantSwim ? n - 1 : n, light);
  if (wantSwim) dealt.push(...await deck.deal(1, deep));
  const cards = dealt.filter(isCard);
  if (cards.length < MIN_ROUND) throw new DryDeck();
  return arrangeSteps(cards.map((d) => ({ depth: d.card.depth, bottle: d.source === 'custom', d })))
    .map(({ d }) => ({ cardId: d.id, source: d.source, ...(d.authorId ? { authorId: d.authorId } : {}) }));
}

export function useStart(): {
  /** A deck is still opening. */
  loading: boolean;
  busy: boolean;
  /** The deck of this mode could not be read. */
  broken: (mode: KyMode) => boolean;
  retry: () => void;
  start: (mode: KyMode, length: number, live: boolean) => Promise<StartResult>;
  join: (launch: PartyLaunch) => Promise<StartResult>;
} {
  const me = useDeck(meDeck);
  const us = useDeck(usDeck);
  const swim = useMutualOptIn(SWIM_KEY).active;
  const where = usePresence();
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const latest = useRef({ me, us, swim, where });
  latest.current = { me, us, swim, where };

  const make = useCallback(async (mode: KyMode, length: number, live: boolean, filter?: DealFilter): Promise<Made> => {
    const now = latest.current;
    const family = mode === 'about-us' ? 'us' : 'me';
    const steps = await deal(family === 'us' ? now.us : now.me, length, now.swim, filter);
    return {
      moduleId: MODULE_ID, mode, pace: live ? 'live' : 'async', reveal: live ? 'per-step' : 'per-session', steps,
      config: { v: 1, family, length: steps.length, swim: now.swim }, autoNotify: false,
    };
  }, []);

  /** One start at a time, however often a card is tapped. */
  const once = useCallback(async (job: () => Promise<string>): Promise<StartResult> => {
    if (running.current) return null;
    running.current = true;
    setBusy(true);
    try {
      return { id: await job() };
    } catch (err) {
      if (err instanceof DryDeck) return 'dry';
      if (err instanceof PartyError && err.code === 'bank-full') return 'full';
      console.warn(`[${MODULE_ID}] could not start a round`, err);
      toast("That round didn't start. Try once more.", { tone: 'bad' });
      return null;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  const start = useCallback((mode: KyMode, length: number, live: boolean) => once(async () => {
    const session = await createSession(await make(mode, clampLength(length), live));
    const { online, at } = latest.current.where;
    if (live && !(online && at?.startsWith(link(MODULE_ID)))) {
      quietly(notifyPartner(session, 'invite', 'A live round of Know Your Otter is open on the Sandbar.'));
    }
    return session.id;
  }), [make, once]);

  const join = useCallback((launch: PartyLaunch) => once(async () => {
    const mode: KyMode = launch.mode === 'about-us' ? 'about-us' : 'both-ways';
    const session = await ensureHandoffSession(launch, () => make(mode, clampLength(launch.rounds ?? LAUNCH_LENGTH), true, launch.filter));
    return session.id;
  }), [make, once]);

  return useMemo(() => ({
    loading: me.status === 'loading' || us.status === 'loading', busy, start, join,
    broken: (mode) => (mode === 'about-us' ? us : me).status === 'error',
    retry: () => { me.retry(); us.retry(); },
  }), [me, us, busy, start, join]);
}
