// Tide Question — everything the screens share, read once at the feature root: who we are, today, every day doc,
// my private drafts, both sides of every sealed pair, and whether the question deck has arrived.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { useCollection, useConnection, useSpace } from '@/core/sdk';
import type { Json, Member } from '@/core/sdk';
import { useUs } from '@/kits/us-common-kit';
import { allowedForMe, dealOne, getPrompt, loadPrompt, prepare, renderText, useDepthDial, useReady } from '@/kits/us-prompt-kit';
import type { Prompt } from '@/kits/us-prompt-kit';
import { useSealedPair, useSealedPairs } from '@/kits/us-seal-kit';
import type { PairState } from '@/kits/us-seal-kit';
import { chooseDeal } from './deal';
import type { DealCtx } from './deal';
import { hasMark, normDay, resolveDay, shelve, togetherCount } from './logic';
import type { AuthorNames, Shelves } from './logic';
import { ANSWERS, DAYS, DRAFTS, dealFields } from './model';
import type { LocalDay, TideAnswer, TideDay, TideDraft } from './model';
import type { PairMap } from './pairs';
import { allDays } from './store';
import type { Pair } from './store';

/** Spec: nothing ever expires, so a sealed answer never drifts over on its own. */
export const PAIR_OPTS = { lapseHours: null } as const;

/** One sealed pair, typed. The kit asks for a JSON type; TideAnswer is JSON, but an interface cannot say so. */
export function useAnswerPair(pairId: string): { state: PairState<TideAnswer>; pair: Pair } {
  const { state, ...pair } = useSealedPair<Json>(ANSWERS, pairId, PAIR_OPTS);
  return { state: state as PairState<unknown> as PairState<TideAnswer>, pair: pair as unknown as Pair };
}

export type Net = 'online' | 'connecting' | 'offline';

export interface Tide {
  me: Member;
  partner: Member | null;
  partnerName: string;
  today: LocalDay;
  net: Net;
  /** the local copies have been read */
  loaded: boolean;
  /** still fetching what the other phone wrote */
  syncing: boolean;
  days: TideDay[];
  byId: ReadonlyMap<LocalDay, TideDay>;
  /** days whose stored doc does not name the question its answers pin (an offline answer met a swap) */
  unsettled: LocalDay[];
  drafts: ReadonlyMap<LocalDay, TideDraft>;
  pairs: PairMap;
  shelves: Shelves;
  count: number;
  deck: 'loading' | 'ready' | 'failed';
  retryDeck(): void;
  /** the prompt this Raft would be dealt for a day, from the current local history */
  pick(dayId: LocalDay): Prompt | null;
  dealCtx(dayId: LocalDay): DealCtx;
  /** fills {partner} and {me} for the person holding this phone */
  say(text: string): string;
  /** names as the author of an answer means them: a label by my partner calls me its {partner} */
  names: { mine: AuthorNames; theirs: AuthorNames };
}

const Ctx = createContext<Tide | null>(null);

export function useTide(): Tide {
  const tide = useContext(Ctx);
  if (!tide) throw new Error('useTide() needs <TideProvider>');
  return tide;
}

const CONNECTING_MS = 2500;

/** A cold start is "connecting" for a moment, not "offline": the offline copy must not flash past. */
function useNet(): Net {
  const { online } = useConnection();
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    setWaited(false);
    if (online) return undefined;
    const timer = setTimeout(() => setWaited(true), CONNECTING_MS);
    return () => clearTimeout(timer);
  }, [online]);
  if (online) return 'online';
  return waited || (typeof navigator !== 'undefined' && navigator.onLine === false) ? 'offline' : 'connecting';
}

function useDeck(): Pick<Tide, 'deck' | 'retryDeck'> {
  const ready = useReady('daily');
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setFailed(false);
    prepare(['daily']).catch(() => {
      if (live) setFailed(true);
    });
    return () => {
      live = false;
    };
  }, [attempt]);
  const retryDeck = useCallback(() => setAttempt((n) => n + 1), []);
  return { deck: ready ? 'ready' : failed ? 'failed' : 'loading', retryDeck };
}

/** An offline answer creates a day doc without its question, or with another one: show the question the marks pin. */
function pinned(d: TideDay): TideDay {
  const id = resolveDay(d).promptId;
  if (!id || (id === d.promptId && d.promptText)) return d;
  const p = getPrompt(id);
  return p ? { ...d, ...dealFields(p) } : { ...d, promptId: id };
}

export function TideProvider({ children }: { children: ReactNode }): ReactElement {
  const { me, partner, profile, today } = useUs();
  const space = useSpace();
  const net = useNet();
  const { syncing } = useConnection();
  const { deck, retryDeck } = useDeck();
  const { effective } = useDepthDial();
  const dayDocs = useCollection<Partial<TideDay>>(DAYS);
  const draftDocs = useCollection<TideDraft>(DRAFTS);
  const pairList = useSealedPairs<Json>(ANSWERS, PAIR_OPTS);

  const days = useMemo(
    () => dayDocs.docs.filter((d) => d.data).map((d) => pinned(normDay(d.id, d.data))),
    // `deck`: the lookup of a pinned question works once the questions are here
    [dayDocs.docs, deck],
  );
  const unsettled = useMemo(() => dayDocs.docs.filter((d) => d.data).map((d) => normDay(d.id, d.data))
    .filter((d) => hasMark(d) && (resolveDay(d).promptId !== d.promptId || !d.promptText)).map((d) => d.day), [dayDocs.docs]);
  const byId = useMemo(() => new Map(days.map((d) => [d.day, d])), [days]);
  const drafts = useMemo(() => new Map(draftDocs.docs.filter((d) => d.data).map((d) => [d.data.day, d.data])), [draftDocs.docs]);
  const pairs = useMemo(() => new Map(pairList.map((p) => [p.pairId, p.state])) as unknown as PairMap, [pairList]);
  const shelves = useMemo(() => {
    const drifted = new Set([...drafts.values()].filter((d) => d.drifted).map((d) => d.day));
    return shelve(days, me.id, partner?.id ?? null, today, drifted);
  }, [days, drafts, me.id, partner?.id, today]);

  const partnerName = partner?.name ?? 'your partner';
  const say = useCallback((text: string) => renderText(text, { me: me.name, partner: partnerName }), [me.name, partnerName]);
  const names = useMemo(() => ({ mine: { me: me.name, partner: partnerName }, theirs: { me: partnerName, partner: me.name } }), [me.name, partnerName]);
  const dealCtx = useCallback((dayId: LocalDay): DealCtx => ({
    spaceId: space.id, dayId, days: allDays(), effectiveDepth: effective, apart: profile.apartMode, dealOne, allowedForMe,
  }), [space.id, effective, profile.apartMode]);
  const pick = useCallback((dayId: LocalDay) => chooseDeal(dealCtx(dayId)), [dealCtx]);

  const loaded = !dayDocs.loading && !draftDocs.loading;
  const value = useMemo<Tide>(() => ({
    me, partner, partnerName, today, net, loaded, syncing, days, unsettled, byId, drafts, pairs, shelves,
    count: togetherCount(days),
    deck, retryDeck, pick, dealCtx, say, names,
  }), [me, partner, partnerName, today, net, loaded, syncing, days, unsettled, byId, drafts, pairs, shelves, deck, retryDeck, pick,
    dealCtx, say, names]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** The full question of a day. Falls back to the snapshot in the day doc when a bundled question no longer exists. */
export function usePrompt(day: Pick<TideDay, 'promptId' | 'promptText' | 'form' | 'depth'>): { prompt: Prompt; known: boolean } {
  const { deck } = useTide();
  const [fetched, setFetched] = useState<Prompt | null>(null);
  const found = getPrompt(day.promptId) ?? (fetched?.id === day.promptId ? fetched : undefined);
  const missing = !found && deck !== 'loading';
  useEffect(() => {
    if (!missing) return undefined;
    let live = true;
    loadPrompt(day.promptId).then((p) => {
      if (live && p) setFetched(p);
    }, () => undefined);
    return () => {
      live = false;
    };
  }, [missing, day.promptId]);
  return useMemo(() => ({
    known: !!found,
    prompt: found ?? {
      id: day.promptId, text: day.promptText, form: day.form, depth: day.depth, topics: [], pack: '', secs: 30, apartOk: true,
      sameRoomOk: true, askMore: [],
    },
  }), [found, day.promptId, day.promptText, day.form, day.depth]);
}
