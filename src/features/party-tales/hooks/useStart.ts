// Taking a tale off the shelf (spec 4.9), and putting it back.
import { useCallback, useRef, useState } from 'react';
import { db, newId } from '@/core/sdk';
import { isQuietContent, PartyError, createSession, ensureHandoffSession, finishPlay, useSession } from '@/kits/party-play-kit';
import type { NewSession, PartyLaunch } from '@/kits/party-play-kit';
import { MODULE_ID, PLACES, RUNS, SOLO, placeId } from '../config';
import type { TaleCard } from '../content';
import { soloSeat } from '../logic/solo';
import { startSeat, startTide, suggestTale } from '../logic/shelf';
import type { TaleSession } from '../logic/shelf';
import { usePair } from './usePair';
import type { Run, SoloRun, TaleConfig } from '../types';

/** Nothing on the shelf passes tonight. */
export class NoTale extends Error {}

export type Started = { path: string } | { problem: 'full' | 'none' | 'error' };

const REV = 1;

export function useStart() {
  const { me, partner } = usePair();
  const [busy, setBusy] = useState<string | null>(null);
  const going = useRef(false);

  const make = useCallback(async (card: TaleCard, pace: 'async' | 'live'): Promise<NewSession<TaleConfig, number>> => {
    await db.load(RUNS);
    const runs = db.list<Run>(RUNS).map((d) => ({ ...d.data, id: d.id }));
    const seed = newId();
    const them = partner?.id ?? '-';
    const creatorSeat = startSeat(runs, card.id, me.id, them, seed);
    return {
      moduleId: MODULE_ID, mode: 'read', pace, reveal: 'per-step', autoNotify: false, seed, quiet: isQuietContent([card]),
      config: { taleId: card.id, rev: REV, creatorSeat, tide: startTide(runs, me.id, them, creatorSeat) },
      steps: Array.from({ length: card.maxStops }, (_, slot) => slot),
    };
  }, [me.id, partner]);

  /** One start at a time, however fast the thumb. */
  const once = useCallback(async (what: string, run: () => Promise<string>): Promise<Started | null> => {
    if (going.current) return null;
    going.current = true;
    setBusy(what);
    try {
      return { path: await run() };
    } catch (err) {
      if (err instanceof NoTale) return { problem: 'none' };
      if (err instanceof PartyError && err.code === 'bank-full') return { problem: 'full' };
      console.warn('[party-tales] could not start a tale', err);
      return { problem: 'error' };
    } finally {
      going.current = false;
      setBusy(null);
    }
  }, []);

  return {
    busy,
    together: useCallback((card: TaleCard) => once('together', async () => `/s/${(await createSession(await make(card, 'async'))).id}`), [once, make]),
    /** Both phones call this; play-kit lets exactly one of them choose. */
    join: useCallback((launch: PartyLaunch, ordered: readonly TaleCard[], openIds: ReadonlySet<string>) => once('join', async () => {
      const session = await ensureHandoffSession(launch, async () => {
        const card = suggestTale(ordered, openIds, launch.filter);
        if (!card) throw new NoTale();
        return make(card, 'live');
      });
      return `/s/${session.id}`;
    }), [once, make]),
    /** One open run with Barnacle for each tale: starting again opens it, unless it is to begin afresh. */
    solo: useCallback((card: TaleCard, afresh = false) => once('solo', async () => {
      await db.load(SOLO);
      const mine = db.list<SoloRun>(SOLO).filter((d) => d.data.taleId === card.id);
      const open = mine.find((d) => d.data.endingId === undefined);
      if (open && !afresh) return `/solo/${open.id}`;
      if (open) await db.del(SOLO, open.id);
      const id = newId();
      await db.set<SoloRun>(SOLO, id, {
        taleId: card.id, rev: REV, seat: soloSeat(mine.filter((d) => d.id !== open?.id).map((d) => d.data), card.id), seed: id,
        answers: [], p: 0, shown: 0,
      }, { private: true });
      return `/solo/${id}`;
    }), [once]),
  };
}

/** Back on the shelf for both, without saying whose idea it was. */
export function usePutBack(session: TaleSession | undefined): () => Promise<void> {
  const { me, partner } = usePair();
  const { withdraw } = useSession(session?.id);
  return useCallback(async () => {
    if (!session) return;
    const touched = partner !== null && (session.sealed[partner.id]?.length ?? 0) > 0;
    let gone = false;
    if (session.createdBy === me.id && !touched) {
      try {
        await withdraw();
        gone = true;
      } catch (err) {
        // The partner got there first, or there is no signal: close it like any other tale.
        if (!(err instanceof PartyError)) throw err;
      }
    }
    if (!gone) {
      await finishPlay({ ...session, quiet: true }, {
        tier: 'none', outcome: { kind: 'shared' }, participants: [me.id], feed: null, summary: { left: true },
      });
    }
    await db.load(PLACES);
    const place = placeId(session.id, me.id);
    if (db.get(PLACES, place)) await db.del(PLACES, place);
  }, [session, me.id, partner, withdraw]);
}
