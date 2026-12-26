// Starting something new (spec 4.1, 4.5, 4.12). Cards are dealt only from a tap or a link, never from a render.
import { useCallback, useRef, useState } from 'react';
import { useSpaceSetting } from '@/core/services';
import { useDeck } from '@/kits/party-deck-kit';
import type { Card, DealFilter, Dealt } from '@/kits/party-deck-kit';
import { PartyError, createSession, ensureHandoffSession } from '@/kits/party-play-kit';
import type { NewSession, Pace, PartyLaunch, PartySession } from '@/kits/party-play-kit';
import { ECHO_SEEDS, ECHO_SEEDS_LAUNCH, MODULE_ID, OURS_SETTING, PER_GIVER_DEFAULT } from '../config';
import { packOf, pairDeck, seedDeck } from '../deck';
import type { BuoyConfig, BuoyStep, EchoConfig, EchoStep, PerGiver, WaveLine } from '../logic/types';
import type { Mode } from './useWaveSessions';

/** Every pack that could be dealt from is resting. */
export class NoCards extends Error {}

export type Started = { id: string } | { problem: 'empty' | 'full' | 'offline' | 'error' };

function problemOf(err: unknown): Started {
  if (err instanceof NoCards) return { problem: 'empty' };
  if (err instanceof PartyError && err.code === 'bank-full') return { problem: 'full' };
  if (err instanceof PartyError && err.code === 'offline') return { problem: 'offline' };
  console.warn('[party-same-wave] could not start a session', err);
  return { problem: 'error' };
}

/** Wildcards are never asked for here; this keeps the types honest. */
const own = <P,>(dealt: readonly Dealt<P>[]): Extract<Dealt<P>, { card: Card<P>; again?: boolean }>[] =>
  dealt.filter((d): d is Extract<Dealt<P>, { card: Card<P>; again?: boolean }> => d.source !== 'wildcard' && d.source !== 'resting');

const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, Math.round(n)));

export function useCreate() {
  const pairs = useDeck(pairDeck);
  const seeds = useDeck(seedDeck);
  const [ours, setOurs] = useSpaceSetting(OURS_SETTING, false);
  const [busy, setBusy] = useState<Mode | null>(null);
  const going = useRef(false);

  const makeBuoy = useCallback(async (perGiver: number, pace: Pace, filter: DealFilter = {}): Promise<NewSession<BuoyConfig, BuoyStep>> => {
    const dealt = own(await pairs.deal(2 * perGiver, { ...filter, include: { custom: true, ...filter.include } }));
    const even = dealt.slice(0, dealt.length - (dealt.length % 2)); // each of you gives as many as the other
    if (even.length === 0) throw new NoCards();
    const lines = even.map((d, i): WaveLine => {
      const pack = packOf(d.id);
      return {
        cardId: d.id, source: d.source, left: d.card.left, right: d.card.right, giver: (i % 2) as 0 | 1,
        ...(d.authorId ? { authorId: d.authorId } : {}), ...(pack ? { pack } : {}), ...(d.card.topics?.length ? { topics: d.card.topics } : {}),
      };
    });
    return {
      moduleId: MODULE_ID, mode: 'buoy', pace, reveal: 'per-step',
      config: { v: 1, perGiver: (lines.length / 2) as PerGiver, ours }, steps: [{ phase: 'clues', lines }, { phase: 'marks' }],
    };
  }, [pairs, ours]);

  const makeEcho = useCallback(async (count: number, pace: Pace, filter?: DealFilter): Promise<NewSession<EchoConfig, EchoStep>> => {
    const dealt = own(await seeds.deal(count, filter));
    if (dealt.length === 0) throw new NoCards();
    const steps = dealt.map((d): EchoStep => ({ cardId: d.id, word: d.card.word, ...(d.card.topics?.length ? { topics: d.card.topics } : {}) }));
    return { moduleId: MODULE_ID, mode: 'echo', pace, reveal: pace === 'live' ? 'per-step' : 'per-session', config: { v: 1, seeds: steps.length }, steps };
  }, [seeds]);

  /** One start at a time, however fast the thumb. */
  const once = useCallback(async (what: Mode, run: () => Promise<unknown>): Promise<Started | null> => {
    if (going.current) return null;
    going.current = true;
    setBusy(what);
    try {
      return { id: (await run() as PartySession).id };
    } catch (err) {
      return problemOf(err);
    } finally {
      going.current = false;
      setBusy(null);
    }
  }, []);

  return {
    pairs, seeds, busy, ours, setOurs,
    startBuoy: (perGiver: PerGiver, pace: Pace = 'async') => once('buoy', async () => createSession(await makeBuoy(perGiver, pace))),
    startEcho: (pace: Pace = 'async') => once('echo', async () => createSession(await makeEcho(ECHO_SEEDS, pace))),
    /** Both phones call this; play-kit lets exactly one of them deal. */
    joinLaunch: (launch: PartyLaunch, mode: string | undefined, rounds: number | undefined) => (mode === 'echo'
      ? once('echo', () => ensureHandoffSession(launch, () => makeEcho(clamp(rounds ?? ECHO_SEEDS_LAUNCH, ECHO_SEEDS_LAUNCH, ECHO_SEEDS), 'live', launch.filter)))
      : once('buoy', () => ensureHandoffSession(launch, () => makeBuoy(clamp(rounds ?? PER_GIVER_DEFAULT, 1, PER_GIVER_DEFAULT), 'live', launch.filter)))),
  };
}
