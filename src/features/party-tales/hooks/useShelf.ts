// What can be on the shelf tonight, and what the two of you (or I, with Barnacle) found there.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useCollection } from '@/core/sdk';
import { useDeck, useResolved, useTonight } from '@/kits/party-deck-kit';
import { useModuleSessions, useSession } from '@/kits/party-play-kit';
import { day } from '@/core/services';
import { MODULE_ID, RUNS, SOLO } from '../config';
import { ALL_TALE_IDS, loadTale } from '../content';
import type { TaleCard } from '../content';
import { taleDeck } from '../deck';
import { newestFirst, openTales, suggestOrder } from '../logic/shelf';
import type { OpenTale, TaleSession } from '../logic/shelf';
import type { Run, RunRecord, SoloRecord, SoloRun, Tale } from '../types';

export function useRuns(): { runs: RunRecord[]; loading: boolean } {
  const { docs, loading } = useCollection<Run>(RUNS);
  const runs = useMemo(() => newestFirst(docs.filter((d) => d.data).map((d) => ({ ...d.data, id: d.id }))), [docs]);
  return { runs, loading };
}

export function useSoloRuns(): { all: SoloRecord[]; finished: (SoloRecord & { endingId: string; at: number })[]; loading: boolean } {
  const { docs, loading } = useCollection<SoloRun>(SOLO);
  return useMemo(() => {
    const all = docs.filter((d) => d.data).map((d) => ({ ...d.data, id: d.id }));
    const finished = all.flatMap((r) => (r.endingId !== undefined && r.at !== undefined ? [{ ...r, endingId: r.endingId, at: r.at }] : []));
    return { all, finished: newestFirst(finished), loading };
  }, [docs, loading]);
}

export interface Shelf {
  status: 'loading' | 'ready' | 'error';
  retry: () => void;
  /** Tales that may be shown, in the order to suggest them. */
  cards: TaleCard[];
  readable: ReadonlySet<string>;
}

/** Fences, comfort and "not for us" are applied live. A tale that is resting is simply not here. */
export function useShelf(): Shelf {
  const { status, cards: dealt } = useResolved(taleDeck, ALL_TALE_IDS);
  const deck = useDeck(taleDeck);
  const { tonight, isSet } = useTonight();
  const { runs } = useRuns();
  const mood = isSet ? tonight.mood : undefined;
  const today = day.today();
  const ours = deck.hearts.ours;
  const { cards, readable } = useMemo(() => {
    const shown = dealt.flatMap((d) => (d.source === 'resting' || d.source === 'wildcard' ? [] : [d.card]));
    return {
      cards: suggestOrder(shown, { runs, hearts: ours, day: today, ...(mood ? { mood } : {}) }),
      readable: new Set(shown.map((c) => c.id)),
    };
  }, [dealt, runs, ours, today, mood]);
  return { status, retry: deck.retry, cards, readable };
}

export interface OpenView {
  /** False until the first load has settled: decide nothing on an empty list before that. */
  ready: boolean;
  open: OpenTale[];
  doubles: TaleSession[];
  /** Put back by one of us, and still on somebody's list of things to see. */
  left: TaleSession[];
  canBank: boolean;
}

export function useOpenTales(readable: ReadonlySet<string>): OpenView {
  const lists = useModuleSessions(MODULE_ID);
  const settled = useSession('-').status === 'missing'; // no such session: the hook says so once the list has loaded
  return useMemo(() => {
    const { open, doubles } = openTales(lists, readable);
    return {
      ready: settled, open, doubles, canBank: lists.canBank,
      left: (lists.toReveal as TaleSession[]).filter((s) => typeof s.summary === 'object' && s.summary !== null && 'left' in s.summary),
    };
  }, [lists, readable, settled]);
}

// ---- The tales' own files ------------------------------------------------------------------------------------

const files = new Map<string, Tale>();
const loading = new Map<string, Promise<Tale>>();

export function fetchTale(id: string): Promise<Tale> {
  const known = files.get(id);
  if (known) return Promise.resolve(known);
  const going = loading.get(id);
  if (going) return going;
  const file = loadTale(id);
  if (!file) return Promise.reject(new Error(`[party-tales] no file for ${id}`));
  const job = file.then((tale) => { files.set(id, tale); return tale; }).finally(() => loading.delete(id));
  loading.set(id, job);
  return job;
}

/** The files of these tales, as they arrive. */
export function useTaleFiles(ids: readonly string[]): { tales: ReadonlyMap<string, Tale>; status: 'loading' | 'ready' | 'stuck'; retry: () => void } {
  const key = [...new Set(ids)].sort().join(' ');
  const [, arrived] = useState(0);
  const [stuck, setStuck] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    const want = key ? key.split(' ') : [];
    Promise.all(want.filter((id) => !files.has(id)).map(fetchTale)).then(
      (got) => { if (alive && got.length) arrived((n) => n + 1); },
      (err) => {
        if (!alive) return;
        console.warn('[party-tales] a tale did not load', err);
        setStuck(key);
      },
    );
    return () => { alive = false; };
  }, [key, attempt]);
  const want = key ? key.split(' ') : [];
  const ready = want.every((id) => files.has(id));
  const retry = useCallback(() => { setStuck(null); setAttempt((n) => n + 1); }, []);
  return { tales: files, status: ready ? 'ready' : stuck === key ? 'stuck' : 'loading', retry };
}

export type TaleState =
  | { status: 'loading' | 'resting' | 'stale' | 'stuck'; retry: () => void; card?: TaleCard }
  | { status: 'ready'; card: TaleCard; tale: Tale; retry: () => void };

/** One tale: may it be shown, and is it here? */
export function useTale(id: string): TaleState {
  const { status, cards } = useResolved(taleDeck, useMemo(() => [id], [id]));
  const deck = useDeck(taleDeck);
  const dealt = cards[0];
  const card = dealt && dealt.source !== 'resting' && dealt.source !== 'wildcard' ? dealt.card : undefined;
  const file = useTaleFiles(useMemo(() => (card ? [id] : []), [card, id]));
  if (status === 'error') return { status: 'stuck', retry: deck.retry };
  if (status === 'loading' || !dealt) return { status: 'loading', retry: deck.retry };
  if (!card) return { status: dealt.source === 'resting' && dealt.stale ? 'stale' : 'resting', retry: deck.retry };
  const tale = file.tales.get(id);
  if (tale) return { status: 'ready', card, tale, retry: file.retry };
  return { status: file.status === 'stuck' ? 'stuck' : 'loading', card, retry: file.retry };
}
