// One read of everything for all screens: content, votes, the shared documents and what the logic makes of them.
import { createContext, use, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { db, now, useCollection, useConnection, useSpace, type Json } from '@/core/sdk';
import { useMySetting, useSpaceSetting } from '@/core/services';
import { useUs, type UsContext } from '@/kits/us-common-kit';
import { useBlindMatch, useSealedPairs, type BlindMatch, type Vote } from '@/kits/us-seal-kit';
import { dealOrder } from './logic/deal';
import { passport, type Passport } from './logic/done';
import { currentDraw, pairIdOf, type CurrentDraw } from './logic/jar';
import { inPile, pileEntries, roundsDone, type PileCtx, type PileEntry } from './logic/pile';
import { COLL, SETTING } from './store';
import type { CustomCardDoc, DateCard, DoneDoc, DrawDoc, Idea, PileDoc, PlanDoc, Row, ScoutDoc } from './types';

/** The body of a sealed jar order. */
export type Order = { order: string[] };
/** An order never lapses into an open letter: it is only ever a means to a pick. */
export const RANK_OPTIONS = { lapseHours: null } as const;

export interface PileRow extends PileEntry {
  card: Idea;
  pending: boolean;
}

export interface DatesState extends UsContext {
  partnerName: string;
  online: boolean;
  /** content, votes and the shared documents have been read from this phone */
  ready: boolean;
  bm: BlindMatch;
  /** my dealing order, whether decided or not */
  order: readonly string[];
  cardOf(id: string): Idea | undefined;
  /** a card, or what a plan or a stamp remembers of one that is gone */
  titleOf(id: string): string;
  ctx: PileCtx;
  pile: PileRow[];
  /** bundled cards the jar may top up from */
  deck: Idea[];
  scouts: Row<ScoutDoc>[];
  book: Passport;
  current: CurrentDraw | null;
  twins: Row<DrawDoc>[];
  expired: Row<DrawDoc>[];
  draws: Row<DrawDoc>[];
  /** ids of documents still on their way, as collection/id */
  pending: ReadonlySet<string>;
  /** the Deck registers here to show matches itself; otherwise a sheet does */
  deckMatches: RefObject<((ids: string[]) => void) | null>;
  /** draws whose picture my own order completed: this phone tells the partner how they came out */
  completes: RefObject<Set<string>>;
  tellMatches: boolean;
  setTellMatches(on: boolean): void;
  feedTitles: boolean;
  setFeedTitles(on: boolean): void;
  /** vote on a bundled card; a yes that completes a match is announced later, all in one go */
  cast(id: string, vote: Vote): void;
  /** the swiping is over: tell the partner about the matches my votes completed */
  flush(): void;
}
/** Everything but the voting, which needs a watcher of its own. */
export type DatesData = Omit<DatesState, 'cast' | 'flush'>;

export const DatesContext = createContext<DatesState | null>(null);
export function useDates(): DatesState {
  const state = use(DatesContext);
  if (!state) throw new Error('us-dates: a screen was drawn outside its App');
  return state;
}

const ideaOfCustom = (id: string, d: CustomCardDoc): Idea => ({
  id, title: d.title, how: [d.how ?? '', ''], emoji: d.emoji, cat: d.cat, place: d.place, cost: d.cost, len: d.len, energy: d.energy,
  apart: d.apart, sameRoom: true, access: false, custom: true,
});

/** The deck itself, in a chunk of its own. `failed` when the phone could not fetch it. */
export function useDeck(): { cards: readonly DateCard[] | null; failed: boolean; retry(): void } {
  const [cards, setCards] = useState<readonly DateCard[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setFailed(false);
    import('./content/dates').then((m) => live && setCards(m.DATES), () => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [attempt]);
  return { cards, failed, retry: () => setAttempt((n) => n + 1) };
}

/** Looks at the clock once a minute, and at once when the app comes back: results and open draws last a day. */
function useMinute(): number {
  const [at, setAt] = useState(now);
  useEffect(() => {
    const look = (): void => setAt(now());
    const timer = setInterval(look, 60_000);
    document.addEventListener('visibilitychange', look);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', look);
    };
  }, []);
  return at;
}

function useRows<T>(coll: string, pending: Set<string>): { map: ReadonlyMap<string, T>; loading: boolean } {
  const { docs, loading } = useCollection<T>(coll);
  const map = useMemo(() => new Map(docs.filter((d) => d.data).map((d) => [d.id, d.data])), [docs]);
  for (const d of docs) if (d.pending) pending.add(`${coll}/${d.id}`);
  return { map, loading };
}
const toRows = <T>(map: ReadonlyMap<string, T>): Row<T>[] => [...map].map(([id, d]) => ({ ...d, id }));

const NO_CARDS: readonly DateCard[] = [];

export function useDatesState(cards: readonly DateCard[] | null): DatesData {
  const us = useUs();
  const space = useSpace();
  const { online } = useConnection();
  const { me, profile } = us;
  const completes = useRef(new Set<string>());
  const deckMatches = useRef<((ids: string[]) => void) | null>(null);

  const content = cards ?? NO_CARDS;
  const order = useMemo(() => dealOrder(content, { spaceId: space.id, me: me.id, apartMode: profile.apartMode }), [content, space.id, me.id, profile.apartMode]);
  const bm = useBlindMatch(COLL.votes, 'main', order);

  const pendingNow = new Set<string>();
  const custom = useRows<CustomCardDoc>(COLL.custom, pendingNow);
  const pileDocs = useRows<PileDoc>(COLL.pile, pendingNow);
  const plans = useRows<PlanDoc>(COLL.plans, pendingNow);
  const done = useRows<DoneDoc>(COLL.done, pendingNow);
  const drawDocs = useRows<DrawDoc>(COLL.draws, pendingNow);
  const scoutDocs = useRows<ScoutDoc>(COLL.scouts, pendingNow);
  const pendingKey = [...pendingNow].sort().join('\n');
  const pending = useMemo<ReadonlySet<string>>(() => new Set(pendingKey ? pendingKey.split('\n') : []), [pendingKey]);

  const byId = useMemo(() => new Map<string, Idea>([
    ...content.map((c): [string, Idea] => [c.id, c]),
    ...[...custom.map].filter(([, d]) => !d.deletedAt).map(([id, d]): [string, Idea] => [id, ideaOfCustom(id, d)]),
  ]), [content, custom.map]);

  const ctx = useMemo<PileCtx>(
    () => ({ matches: bm.matches, matchedAt: bm.matchedAt, custom: custom.map, pile: pileDocs.map, plans: plans.map, done: done.map }),
    [bm.matches, bm.matchedAt, custom.map, pileDocs.map, plans.map, done.map],
  );
  const pile = useMemo(() => pileEntries(ctx).flatMap((e): PileRow[] => {
    const card = byId.get(e.cardId);
    return card ? [{ ...e, card, pending: pending.has(`${COLL.custom}/${e.cardId}`) || pending.has(`${COLL.pile}/${e.cardId}`) }] : [];
  }), [ctx, byId, pending]);
  const deck = useMemo(
    () => content.filter((c) => !c.retired && !inPile(c.id, ctx) && !ctx.pile.get(c.id)?.tucked && roundsDone(c.id, ctx.done) === 0),
    [content, ctx],
  );

  const pairs = useSealedPairs<Order>(COLL.ranks, RANK_OPTIONS);
  const minute = useMinute();
  const draws = useMemo(() => toRows(drawDocs.map), [drawDocs.map]);
  const jar = useMemo(() => {
    const byPair = new Map(pairs.map((p) => [p.pairId, p.state]));
    // `minute` may lag behind a draw that was just shaken; the clock itself never does.
    return currentDraw(draws, (id) => byPair.get(pairIdOf(id)), Math.max(minute, now()));
  }, [pairs, draws, minute]);

  const scouts = useMemo(() => toRows(scoutDocs.map), [scoutDocs.map]);
  const book = useMemo(() => passport(done.map), [done.map]);
  const [tellMatches, setTell] = useMySetting<boolean>(SETTING.tellMatches, true);
  const [feedTitles, setTitles] = useSpaceSetting<boolean>(SETTING.feedTitles, true);

  const loading = custom.loading || pileDocs.loading || plans.loading || done.loading || drawDocs.loading || scoutDocs.loading;
  const ready = cards !== null && bm.ready && !loading;
  return useMemo<DatesData>(() => ({
    ...us, partnerName: us.partner?.name ?? 'your other half', online, ready, bm, order, ctx, pile, deck, scouts, book, draws, pending, deckMatches, completes,
    cardOf: (id) => byId.get(id),
    titleOf: (id) => byId.get(id)?.title ?? [...ctx.done.values(), ...ctx.plans.values()].find((d) => d.cardId === id)?.title ?? 'A date idea',
    current: jar.current, twins: jar.twins, expired: jar.expired,
    tellMatches, setTellMatches: (on) => void setTell(on), feedTitles, setFeedTitles: (on) => void setTitles(on),
  }), [us, online, ready, bm, order, ctx, pile, deck, scouts, book, draws, pending, byId, jar, tellMatches, setTell, feedTitles, setTitles]);
}

/** True once my synced settings have been read; before that a fallback looks like "nothing yet". */
export function useSettingsLoaded(): boolean {
  const { loading } = useCollection<Json>('core.mysettings');
  return !loading && !db.isLoading('core.mysettings');
}
