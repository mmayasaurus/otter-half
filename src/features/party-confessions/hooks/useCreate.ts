// Starting something new (spec 4.1, 4.11). Cards are dealt only from a tap or a link, never from a render.
import { useCallback, useRef, useState } from 'react';
import { useDeck } from '@/kits/party-deck-kit';
import type { DealFilter, DeckHandle } from '@/kits/party-deck-kit';
import { PartyError, createSession, ensureHandoffSession } from '@/kits/party-play-kit';
import type { NewSession, Pace, PartyLaunch } from '@/kits/party-play-kit';
import { toast } from '@/core/ui';
import { LAUNCH_NEVER, LAUNCH_WHICH, MODULE_ID, NEVER_CARDS, WHICH_CARDS } from '../config';
import { neverDeck, whichDeck } from '../decks';
import { buildSteps, packOf } from '../logic/deal';
import type { AnyStep, ConfConfig, DeckKey, WhichPrompt } from '../logic/types';

/** Fences, Tonight and retired cards left nothing to deal. */
class NoCards extends Error {}

export type Started = { id: string } | { problem: 'empty' | 'full' | 'offline' | 'error' };

function problemOf(err: unknown): Started {
  if (err instanceof NoCards) return { problem: 'empty' };
  if (err instanceof PartyError && err.code === 'bank-full') return { problem: 'full' };
  if (err instanceof PartyError && err.code === 'offline') return { problem: 'offline' };
  console.warn('[party-confessions] could not start a session', err);
  return { problem: 'error' };
}

export const RESTING_LINE = 'This deck is resting tonight. Try the other one.';

/** Says what went wrong, in one place. Returns the session id when nothing did. */
export function startedId(r: Started | null): string | null {
  if (!r) return null;
  if ('id' in r) return r.id;
  toast({
    full: 'Three are already floating.', empty: RESTING_LINE, offline: 'Starting this one together needs a connection. Try again in a moment.',
    error: 'The deck got tangled. Try again.',
  }[r.problem], { tone: 'warn' });
  return null;
}

export const fullStack = (deck: DeckKey): number => (deck === 'which' ? WHICH_CARDS : NEVER_CARDS);

export function useCreate() {
  const which = useDeck(whichDeck);
  const never = useDeck(neverDeck);
  const [busy, setBusy] = useState<DeckKey | null>(null);
  const going = useRef(false);

  const make = useCallback(async (deck: DeckKey, count: number, pace: Pace, filter: DealFilter = {}): Promise<NewSession<ConfConfig, AnyStep>> => {
    const handle = (deck === 'which' ? which : never) as DeckHandle<WhichPrompt>;
    const dealt = await handle.deal(count, { depth: [1, 3], ...filter, include: { ...filter.include, custom: true, wildcards: false } });
    const steps = buildSteps(dealt, packOf);
    if (steps.length === 0) throw new NoCards();
    return {
      moduleId: MODULE_ID, mode: deck, pace, reveal: pace === 'async' ? 'per-session' : 'per-step', config: { v: 1, deck, count: steps.length }, steps,
    };
  }, [which, never]);

  /** One start at a time, however fast the thumb. */
  const once = useCallback(async (deck: DeckKey, run: () => Promise<{ id: string }>): Promise<Started | null> => {
    if (going.current) return null;
    going.current = true;
    setBusy(deck);
    try {
      return { id: (await run()).id };
    } catch (err) {
      return problemOf(err);
    } finally {
      going.current = false;
      setBusy(null);
    }
  }, []);

  return {
    decks: { which, never },
    busy,
    start: (deck: DeckKey, count: number, pace: Pace = 'async') => once(deck, async () => createSession(await make(deck, count, pace))),
    /** Both phones call this; play-kit lets exactly one of them deal. */
    joinLaunch: (launch: PartyLaunch, mode: string | undefined, rounds: number | undefined, filter: DealFilter | undefined) => {
      const deck: DeckKey = mode === 'never' ? 'never' : 'which';
      const asked = Math.round(rounds ?? (deck === 'which' ? LAUNCH_WHICH : LAUNCH_NEVER));
      return once(deck, () => ensureHandoffSession(launch, () => make(deck, Math.min(fullStack(deck), Math.max(1, asked)), 'live', filter)));
    },
  };
}
export type Create = ReturnType<typeof useCreate>;
