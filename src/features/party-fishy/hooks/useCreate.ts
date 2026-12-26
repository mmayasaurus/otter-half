// Starting something (spec 4.1, 4.12). Facts are dealt only from a tap or a link, never from a render.
import { useCallback, useRef, useState } from 'react';
import { db, newId, now, useMe } from '@/core/sdk';
import { useDeck } from '@/kits/party-deck-kit';
import type { DealFilter } from '@/kits/party-deck-kit';
import { PartyError, createSession, ensureHandoffSession } from '@/kits/party-play-kit';
import type { NewSession, PartyLaunch } from '@/kits/party-play-kit';
import { LAUNCH_FACTS, LAUNCH_MAX, MODULE_ID, SOLO, SOLO_FACTS, SOLO_KEEP_MS } from '../config';
import { factDeck, toSnaps } from '../decks';
import type { FactsConfig, FactsStep, SoloRun } from '../logic/types';

class NoFacts extends Error {}

export type Started = { id: string } | { problem: 'empty' | 'full' | 'offline' | 'error' };
export type Starting = 'round' | 'solo';

function problemOf(err: unknown): Started {
  if (err instanceof NoFacts) return { problem: 'empty' };
  if (err instanceof PartyError && err.code === 'bank-full') return { problem: 'full' };
  if (err instanceof PartyError && err.code === 'offline') return { problem: 'offline' };
  console.warn('[party-fishy] could not start', err);
  return { problem: 'error' };
}

/** Catches from long ago have paid out and have nothing left to show. */
async function sweepOldCatches(me: string): Promise<void> {
  const old = db.list<SoloRun>(SOLO).filter((d) => d.data?.by === me && d.data.startedAt < now() - SOLO_KEEP_MS);
  if (old.length) await db.batch(old.slice(0, 50).map((d) => ({ op: 'del' as const, coll: SOLO, id: d.id })));
}

export function useCreate() {
  const me = useMe();
  const deck = useDeck(factDeck);
  const [busy, setBusy] = useState<Starting | null>(null);
  const going = useRef(false);

  const makeRound = useCallback(async (count: number, pace: 'async' | 'live', filter?: DealFilter): Promise<NewSession<FactsConfig, FactsStep>> => {
    const facts = toSnaps(await deck.deal(count, filter));
    if (facts.length === 0) throw new NoFacts();
    return {
      moduleId: MODULE_ID, mode: 'facts', pace, reveal: 'per-step',
      config: { v: 1, flow: pace === 'live' ? 'fact' : 'batch', facts },
      steps: [...facts.map((_, f): FactsStep => ({ ph: 'w', f })), ...facts.map((_, f): FactsStep => ({ ph: 'p', f }))],
    };
  }, [deck]);

  /** One start at a time, however fast the thumb. */
  const once = useCallback(async (what: Starting, run: () => Promise<string>): Promise<Started | null> => {
    if (going.current) return null;
    going.current = true;
    setBusy(what);
    try {
      return { id: await run() };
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
    startRound: (count: number, pace: 'async' | 'live' = 'async') =>
      once('round', async () => (await createSession(await makeRound(count, pace))).id),
    startSolo: () => once('solo', async () => {
      const facts = toSnaps(await deck.deal(SOLO_FACTS));
      if (facts.length === 0) throw new NoFacts();
      const id = newId();
      const run: SoloRun = { v: 1, by: me.id, startedAt: now(), facts, picks: [] };
      await db.set(SOLO, id, run);
      sweepOldCatches(me.id).catch((err) => console.warn('[party-fishy] old catches', err));
      return id;
    }),
    /** Both phones call this; play-kit lets exactly one of them deal. */
    joinLaunch: (launch: PartyLaunch, rounds: number | undefined) => once('round', async () => {
      const count = Math.min(LAUNCH_MAX, Math.max(1, Math.round(rounds ?? LAUNCH_FACTS)));
      return (await ensureHandoffSession(launch, () => makeRound(count, 'live', launch.filter))).id;
    }),
  };
}
