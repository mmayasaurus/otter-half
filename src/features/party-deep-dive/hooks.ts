// Live views over the documents: the decks, the history, one dive, and the partner's little signs of life.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useChannel, useCollection, useConnection, useDoc, useMe, usePartner, now } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { surfacingDeck, useDeck, useResolved, useTonight, wildcardDeck } from '@/kits/party-deck-kit';
import type { Dealt, Setting } from '@/kits/party-deck-kit';
import { useSealedAll, useSession } from '@/kits/party-play-kit';
import type { PartySession } from '@/kits/party-play-kit';
import { ANSWERS, byMember, MODULE, PICKS, PLANS, TIDES } from './data';
import type { Decks, OursEntry } from './data';
import { deepDeck, isSurfacingId } from './deck';
import type { DiveCard } from './deck';
import { exchangesOf, lastAnsweredOf } from './logic/history';
import type { Exchange } from './logic/history';
import { HERE_BEAT_MS, HERE_TTL_MS, TYPING_THROTTLE_MS, TYPING_TTL_MS } from './logic/plan';
import type { Answer, Cfg, DepthPick, Plan, SeenEntry, Entry, Step, Sum, Tide } from './logic/plan';
import { viewOf } from './logic/view';
import type { View } from './logic/view';

// ---- history and decks ------------------------------------------------------------------------------------

export function useExchanges(): { exchanges: Exchange[]; loading: boolean } {
  const { docs, loading } = useCollection<Answer>(ANSWERS);
  const { docs: plans } = useCollection<Plan>(PLANS);
  const exchanges = useMemo(() => {
    const drifted = new Set<string>();
    for (const p of plans) {
      if (!p.data) continue;
      for (const [i, s] of Object.entries(p.data.slots)) if (s.drifted) drifted.add(`${p.id}.${i}`);
    }
    return exchangesOf(docs.map((d) => ({ ...d, data: d.locked ? undefined : d.data })), (sid, slot) => drifted.has(`${sid}.${slot}`));
  }, [docs, plans]);
  return { exchanges, loading };
}

const NO_IDS: string[] = [];

/** The Ours pile as cards that may be shown right now. */
export function useOurs(): { status: 'loading' | 'ready' | 'error'; cards: OursCardView[] } {
  const deck = useDeck(deepDeck);
  const ids = useMemo(() => (deck.hearts.ours.size ? [...deck.hearts.ours].sort() : NO_IDS), [deck.hearts.ours]);
  const { status, cards } = useResolved(deepDeck, ids);
  return useMemo(() => ({ status, cards: cards.flatMap((c) => (c.source === 'resting' || c.source === 'wildcard' ? [] : [{
    id: c.id, depth: c.card.depth, heat: c.card.heat, text: c.card.text, setting: c.card.setting ?? 'anywhere', ...(c.authorId ? { authorId: c.authorId } : {}),
  }])) }), [status, cards]);
}
export interface OursCardView extends OursEntry { text: string; setting: Setting }

export function useDecks(): Decks {
  const deep = useDeck(deepDeck);
  const surfacing = useDeck(surfacingDeck);
  const wild = useDeck(wildcardDeck);
  const { cards } = useOurs();
  const { tonight, isSet } = useTonight();
  const ours = useMemo(() => cards.filter((c) => c.setting === 'anywhere' || (isSet && c.setting === tonight.setting)), [cards, isSet, tonight.setting]);
  const { exchanges } = useExchanges();
  const lastAnswered = useMemo(() => lastAnsweredOf(exchanges), [exchanges]);
  return useMemo(() => ({ deep, surfacing, wild, ours, lastAnswered }), [deep, surfacing, wild, ours, lastAnswered]);
}

export interface CardView {
  status: 'loading' | 'ready' | 'error';
  /** null = not to be shown any more */
  card: { id: string; text: string; followUp?: string; authorId?: string } | null;
}

const asView = (id: string, status: CardView['status'], d: Dealt<{ text: string }> | undefined): CardView => {
  if (status !== 'ready' || !d || d.id !== id) return { status: status === 'ready' ? 'loading' : status, card: null };
  if (d.source === 'resting') return { status, card: null };
  return { status, card: { id: d.id, text: d.card.text, followUp: d.card.followUps?.[0], ...('authorId' in d && d.authorId ? { authorId: d.authorId } : {}) } };
};

/** One dealt card, prompt or closing, as text. */
export function useSlotCard(cardId: string | undefined): CardView {
  const closing = cardId !== undefined && isSurfacingId(cardId);
  const deepIds = useMemo(() => (cardId && !closing ? [cardId] : NO_IDS), [cardId, closing]);
  const closingIds = useMemo(() => (cardId && closing ? [cardId] : NO_IDS), [cardId, closing]);
  const deep = useResolved(deepDeck, deepIds);
  const surf = useResolved(surfacingDeck, closingIds);
  return useMemo(() => {
    if (!cardId) return { status: 'loading', card: null };
    return closing ? asView(cardId, surf.status, surf.cards[0]) : asView(cardId, deep.status, deep.cards[0] as Dealt<DiveCard> | undefined);
  }, [cardId, closing, deep, surf]);
}

/** Many cards at once, for lists. Absent = may not be shown. */
export function useCardTexts(ids: readonly string[]): { ready: boolean; texts: ReadonlyMap<string, string> } {
  const key = [...new Set(ids)].sort().join(' ');
  const [deepIds, surfIds] = useMemo(() => {
    const all = key ? key.split(' ') : [];
    return [all.filter((id) => !isSurfacingId(id)), all.filter(isSurfacingId)];
  }, [key]);
  const deep = useResolved(deepDeck, deepIds);
  const surf = useResolved(surfacingDeck, surfIds);
  return useMemo(() => {
    const texts = new Map<string, string>();
    for (const c of [...deep.cards, ...surf.cards]) if (c.source !== 'resting') texts.set(c.id, c.card.text);
    return { ready: deep.status !== 'loading' && surf.status !== 'loading', texts };
  }, [deep, surf]);
}

// ---- connection -------------------------------------------------------------------------------------------

/** Offline only after it lasted a moment: a socket that is still opening is not a missing signal. */
export function useOnline(): boolean {
  const { online } = useConnection();
  const [lost, setLost] = useState(false);
  useEffect(() => {
    if (online) {
      setLost(false);
      return undefined;
    }
    const t = setTimeout(() => setLost(true), 1500);
    return () => clearTimeout(t);
  }, [online]);
  return online || !lost;
}

// ---- room -------------------------------------------------------------------------------------------------

const ROOM_REM = 28;
/** Measured on the screen, not the window: a keyboard sliding in must not move the field somebody is typing in. */
const isRoomy = (): boolean => window.screen.height / (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) >= ROOM_REM;

/** Is the screen tall enough, at this text size, for buttons that stay at the bottom? */
export function useRoomy(): boolean {
  const [roomy, setRoomy] = useState(isRoomy);
  useEffect(() => {
    const look = (): void => setRoomy(isRoomy());
    window.addEventListener('resize', look);
    const watch = new MutationObserver(look);
    watch.observe(document.documentElement, { attributes: true });
    return () => { window.removeEventListener('resize', look); watch.disconnect(); };
  }, []);
  return roomy;
}

// ---- one dive ---------------------------------------------------------------------------------------------

export interface Dive {
  status: 'loading' | 'ready' | 'missing';
  sid: string;
  me: Member;
  partner: Member | null;
  online: boolean;
  session?: PartySession<Cfg, Step, Sum>;
  plan?: Plan;
  view?: View;
  sealedMine: readonly number[];
  sealedTheirs: readonly number[];
  mine: Readonly<Record<number, SeenEntry>>;
  theirs: Readonly<Record<number, SeenEntry>>;
  sealedAt(slot: number): number;
  picks: { mine?: DepthPick; theirs?: DepthPick };
  tides: { mine?: Tide; theirs?: Tide };
  withdraw(): Promise<void>;
}

const NONE: readonly number[] = [];

export function useDive(sid: string): Dive {
  const me = useMe();
  const partner = usePartner();
  const online = useOnline();
  const { status, session, withdraw } = useSession<Cfg, Step, Sum>(sid);
  const { data: plan } = useDoc<Plan>(PLANS, sid);
  const all = useSealedAll<Entry>(sid);
  const myPick = useDoc<DepthPick>(PICKS, byMember(sid, me.id));
  const theirPick = useDoc<DepthPick>(PICKS, partner ? byMember(sid, partner.id) : null);
  const myTide = useDoc<Tide>(TIDES, byMember(sid, me.id));
  const theirTide = useDoc<Tide>(TIDES, partner ? byMember(sid, partner.id) : null);

  // A plan follows its session within moments. If it never comes, the dive is gone.
  const [lost, setLost] = useState(false);
  const waiting = status === 'ready' && !plan;
  useEffect(() => {
    if (!waiting) {
      setLost(false);
      return undefined;
    }
    const t = setTimeout(() => setLost(true), 6000);
    return () => clearTimeout(t);
  }, [waiting]);

  return useMemo<Dive>(() => {
    const sealedMine = session?.sealed[me.id] ?? NONE;
    const sealedTheirs = partner ? session?.sealed[partner.id] ?? NONE : NONE;
    const mine: Record<number, SeenEntry> = {};
    const theirs: Record<number, SeenEntry> = {};
    for (const e of all.mine) mine[e.step] = e.answer;
    for (const e of all.partner) theirs[e.step] = e.answer;
    const sealedAt = (slot: number): number =>
      Math.max(0, ...[...all.mine, ...all.partner].filter((e) => e.step === slot).map((e) => e.sealedAt));
    const gone = status === 'missing' || session?.status === 'archived' || lost;
    const ready = !gone && session !== undefined && plan !== undefined && !myPick.loading;
    return {
      status: gone ? 'missing' : ready ? 'ready' : 'loading',
      sid, me, partner, online, session, plan, sealedMine, sealedTheirs, mine, theirs, sealedAt, withdraw,
      picks: { mine: myPick.data, theirs: theirPick.data },
      tides: { mine: myTide.data, theirs: theirTide.data },
      ...(ready && plan ? { view: viewOf({ plan, me: me.id, havePick: myPick.doc !== undefined, sealedMine, sealedTheirs, mine, theirs, online }) } : {}),
    };
  }, [sid, me, partner, online, status, session, plan, all, lost, withdraw, myPick, theirPick, myTide.data, theirTide.data]);
}

// ---- signs of life ----------------------------------------------------------------------------------------

type LiveMsg =
  | { sid: string; t: 'here'; slot: number }
  | { sid: string; t: 'typing'; slot: number }
  | { sid: string; t: 'talking'; on: boolean };

export interface Live {
  here: boolean;
  typing: boolean;
  /** server-free clock of the last beat, for the notice at the end of a visit */
  heardAt(): number;
  touch(): void;
  talking: boolean;
  setTalking(on: boolean): void;
}

/** Best effort and never stored: is my partner in this same dive, and are we talking? */
export function useLive(sid: string, slot: number): Live {
  const [beat, setBeat] = useState({ here: 0, typing: 0 });
  const [talking, setTalkingState] = useState(false);
  const [, tick] = useState(0);
  const heard = useRef(0);
  const at = useRef(slot);
  at.current = slot;
  const send = useChannel<LiveMsg>(`${MODULE}.live`, (msg) => {
    if (!msg || msg.sid !== sid) return;
    const t = now();
    heard.current = t;
    if (msg.t === 'talking') setTalkingState(msg.on === true);
    setBeat((b) => ({ here: t, typing: msg.t === 'typing' ? t : b.typing }));
  });

  useEffect(() => {
    const say = (): void => { if (document.visibilityState === 'visible') send({ sid, t: 'here', slot: at.current }); };
    say();
    const id = setInterval(() => { say(); tick((n) => n + 1); }, HERE_BEAT_MS);
    document.addEventListener('visibilitychange', say);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', say); };
  }, [sid, send]);

  // Someone who has just arrived should not look away for ten seconds: answer a first beat at once.
  const here = beat.here > 0 && now() - beat.here < HERE_TTL_MS;
  useEffect(() => { if (here) send({ sid, t: 'here', slot: at.current }); }, [here, sid, send]);

  useEffect(() => {
    if (!beat.typing) return undefined;
    const id = setTimeout(() => tick((n) => n + 1), TYPING_TTL_MS + 50);
    return () => clearTimeout(id);
  }, [beat.typing]);

  const lastTouch = useRef(0);
  const touch = useCallback(() => {
    const t = Date.now();
    if (t - lastTouch.current < TYPING_THROTTLE_MS) return;
    lastTouch.current = t;
    send({ sid, t: 'typing', slot: at.current });
  }, [send, sid]);
  const setTalking = useCallback((on: boolean) => {
    setTalkingState(on);
    send({ sid, t: 'talking', on });
  }, [send, sid]);
  const heardAt = useCallback(() => heard.current, []);
  return { here, typing: here && now() - beat.typing < TYPING_TTL_MS, heardAt, touch, talking, setTalking };
}
