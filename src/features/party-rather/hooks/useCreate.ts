// Starting something new (spec 4.1, 4.2, 4.11). Cards are dealt only from a tap or a link, never from a render.
import { useCallback, useMemo, useRef, useState } from 'react';
import { newId } from '@/core/sdk';
import { useComfort, useDeck } from '@/kits/party-deck-kit';
import type { DealFilter, Topic } from '@/kits/party-deck-kit';
import { PartyError, createSession, ensureHandoffSession, useModuleSessions } from '@/kits/party-play-kit';
import type { NewSession, Pace, PartyLaunch, PartySession } from '@/kits/party-play-kit';
import { LAUNCH_CARDS, MIN_POOLS, MODULE_ID, SESSION_CARDS } from '../config';
import { POOLS } from '../content/pools';
import { dilemmaDeck } from '../deck';
import { buildSteps } from '../logic/arc';
import { eligiblePools, fencedPools, generatePairs, pairKey } from '../logic/pairs';
import { TONES } from '../logic/types';
import type { DilemmaStep, DilemmasConfig, SplitConfig, SplitStep, Tone } from '../logic/types';

/** Nothing could be dealt with these tones. */
export class NoCards extends Error {}

export type Started = { id: string } | { problem: 'empty' | 'full' | 'offline' | 'error' };

const RECENT_RUNS = 5;

function problemOf(err: unknown): Started {
  if (err instanceof NoCards) return { problem: 'empty' };
  if (err instanceof PartyError && err.code === 'bank-full') return { problem: 'full' };
  if (err instanceof PartyError && err.code === 'offline') return { problem: 'offline' };
  console.warn('[party-rather] could not start a session', err);
  return { problem: 'error' };
}

export function useCreate() {
  const deck = useDeck(dilemmaDeck);
  const { myFences } = useComfort();
  const lists = useModuleSessions(MODULE_ID);
  const [busy, setBusy] = useState<'dilemmas' | 'split-second' | null>(null);
  const going = useRef(false);

  const recentKeys = useMemo(() => {
    const runs = [lists.forMe, lists.mineWaiting, lists.toReveal, lists.resumable, lists.recent].flat()
      .filter((s) => s.mode === 'split-second').sort((x, y) => y.createdAt - x.createdAt).slice(0, RECENT_RUNS);
    return new Set(runs.flatMap((s) => (s.steps[0] as SplitStep).pairs.map(pairKey)));
  }, [lists]);

  const makeDilemmas = useCallback(async (count: number, tones: readonly Tone[], pace: Pace, filter: DealFilter = {}):
  Promise<NewSession<DilemmasConfig, DilemmaStep>> => {
    const dealt = await deck.deal(count, { depth: [1, 3], packs: [...tones], ...filter, include: { custom: true, ...filter.include } });
    const steps = buildSteps(dealt);
    if (steps.length === 0) throw new NoCards();
    return {
      moduleId: MODULE_ID, mode: 'dilemmas', pace, reveal: pace === 'async' ? 'per-session' : 'per-step',
      config: { v: 1, tones: [...tones], count: steps.length }, steps, autoNotify: false,
    };
  }, [deck]);

  const makeSplit = useCallback((pace: Pace): NewSession<SplitConfig, SplitStep> => {
    const runSeed = newId();
    const pairs = generatePairs(runSeed, POOLS, { excludePools: fencedPools(POOLS, myFences as ReadonlySet<Topic>), recentKeys });
    return {
      moduleId: MODULE_ID, mode: 'split-second', pace, reveal: 'per-session', config: { v: 1, runSeed }, steps: [{ pairs }], autoNotify: false,
    };
  }, [myFences, recentKeys]);

  /** One start at a time, however fast the thumb. */
  const once = useCallback(async (what: 'dilemmas' | 'split-second', run: () => Promise<PartySession>): Promise<Started | null> => {
    if (going.current) return null;
    going.current = true;
    setBusy(what);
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
    deck,
    busy,
    splitOpen: eligiblePools(POOLS, fencedPools(POOLS, myFences as ReadonlySet<Topic>)).length >= MIN_POOLS,
    startDilemmas: (o: { count: number; tones?: readonly Tone[]; pace?: Pace }) =>
      once('dilemmas', async () => createSession(await makeDilemmas(o.count, o.tones ?? TONES, o.pace ?? 'async')) as Promise<PartySession>),
    startSplit: (pace: Pace) => once('split-second', () => createSession(makeSplit(pace)) as Promise<PartySession>),
    /** Both phones call this; play-kit lets exactly one of them deal. */
    joinLaunch: (launch: PartyLaunch, mode: string | undefined, rounds: number | undefined) =>
      once(mode === 'split-second' ? 'split-second' : 'dilemmas', async () => {
        if (mode === 'split-second') return await ensureHandoffSession(launch, async () => makeSplit('live')) as PartySession;
        const count = Math.min(SESSION_CARDS, Math.max(1, Math.round(rounds ?? LAUNCH_CARDS)));
        return await ensureHandoffSession(launch, () => makeDilemmas(count, TONES, 'live', launch.filter)) as PartySession;
      }),
  };
}
