// Everything the screens of the lodge read, gathered once per visit.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { now, useConnection, useMe, usePartner } from '@/core/sdk';
import { useWallet } from '@/core/services';
import { toast } from '@/core/ui';
import { useContent } from '@/kits/rpg-content';
import type { ContentState } from '@/kits/rpg-content';
import type { ContentIndex, HeroBuild, MemberId } from '@/kits/rpg-engine';
import { STATION_IDS, RpgError, rpg, rpgErrorLine, rpgLinks, rpgMoments, useMaterials, useParty, usePlaques, useStations, useTimers, useYarn } from '@/kits/rpg-save';
import type { Campaign, PartyView, PlaqueDoc, StationId, TimerDoc } from '@/kits/rpg-save';
import { namesFromContent } from '@/kits/rpg-ui';
import type { RpgNames, RpgPartyView } from '@/kits/rpg-ui';
import { CHAPTER_ORDER, errandById, givesLine, pickLists, stationDefs, useAllFlags } from './adapters';
import { devicePending, putIn, setInPlace, settlePending, tellBack, tellBuilt } from './deeds';
import type { PutResult } from './deeds';
import { byOf, errandRows, lodgersOf, nextBackAt, openPick, payloadOf, plaquesFor, seated, stationView, unreadDockets, utcDay } from './model';
import type { ErrandRow, Flags, Lodger, Part, PickList, StationView } from './model';
import { levelNews, useSeen } from './seen';
import type { SeenApi } from './seen';
import { T, say } from './strings';

export type Levels = Record<StationId, number>;
export interface Lodge extends SeenApi {
  campaign: Campaign;
  party: PartyView;
  meId: MemberId;
  /** Server time, fresh enough for a door: it moves every 20 seconds and whenever an errand ends. */
  at: number;
  online: boolean;
  /** Core content, with the packs of the tied chapters once they are here. */
  index: ContentIndex | null;
  core: ContentState;
  packs: ContentState;
  levels: Levels;
  /** null: content has no station plans. */
  stations: StationView[] | null;
  plaques: PlaqueDoc[];
  timers: TimerDoc[];
  rows: ErrandRow[];
  unread: TimerDoc[];
  flags: Flags;
  lodgers: Lodger[];
  seats: Lodger[];
  pick: PickList | null;
  names?: RpgNames;
  view: RpgPartyView;
  hero(id: MemberId): HeroBuild | undefined;
  /** The Tender's name, or the member's while there is no Tender. */
  nameOf(id: MemberId): string;
  /** What I could put in: my materials and, as 'shells', the wallet. */
  mine: Part;
  put(stationId: StationId, part: Part): Promise<PutResult>;
  settle(stationId: StationId, next: number): Promise<void>;
  /** Opens a finished errand for both of us. false: the server's clock says it is still on its way. */
  claim(timerId: string): Promise<boolean>;
  /** A station went up since I last looked, seen during this visit. */
  builtNews: boolean;
}

const Ctx = createContext<Lodge | null>(null);
export function useLodge(): Lodge {
  const lodge = useContext(Ctx);
  if (!lodge) throw new Error('useLodge outside of the lodge');
  return lodge;
}

const TICK_MS = 20_000;
/** No timers while nobody looks; the time is read afresh on coming back. */
function useDoorClock(timers: readonly TimerDoc[]): number {
  const [at, setAt] = useState(now);
  const next = nextBackAt(timers, at);
  useEffect(() => {
    let tick: ReturnType<typeof setInterval> | undefined;
    let due: ReturnType<typeof setTimeout> | undefined;
    const stop = (): void => { clearInterval(tick); clearTimeout(due); };
    const look = (): void => {
      stop();
      if (document.visibilityState === 'hidden') return;
      tick = setInterval(() => setAt(now()), TICK_MS);
      const wait = next === undefined ? Infinity : next - now();
      if (wait < TICK_MS) due = setTimeout(() => setAt(now()), Math.max(0, wait) + 40);
    };
    const back = (): void => { look(); if (document.visibilityState !== 'hidden') setAt(now()); };
    look();
    document.addEventListener('visibilitychange', back);
    return () => { stop(); document.removeEventListener('visibilitychange', back); };
  }, [next, at]);
  return at;
}

export function LodgeProvider({ campaign, children }: { campaign: Campaign; children: ReactNode }): ReactNode {
  const me = useMe();
  const partnerMember = usePartner();
  const party = useParty();
  const { online, syncing } = useConnection();
  const { shells } = useWallet();
  const mats = useMaterials();
  const states = useStations();
  const plaques = usePlaques();
  const timers = useTimers('errand');
  const yarn = useYarn({ limit: 50 });
  const flags = useAllFlags();
  const at = useDoorClock(timers);
  const core = useContent();
  const tied = campaign.linesTied;
  const packs = useContent(tied);
  const index = packs.index ?? core.index;

  const { me: mine, partner: theirs } = party;
  const heroes = useMemo(() => [mine, theirs].flatMap((h) => (h ? [h] : [])), [mine, theirs]);
  const hero = useCallback((id: MemberId) => heroes.find((h) => h.memberId === id), [heroes]);
  const nameOf = useCallback((id: MemberId): string => {
    const member = id === me.id ? me : id === partnerMember?.id ? partnerMember : undefined;
    return hero(id)?.name ?? member?.name ?? say(T.someone);
  }, [hero, me, partnerMember]);

  const levels = useMemo(() => Object.fromEntries(STATION_IDS.map((id) => [id, states[id]?.level ?? 1])) as Levels, [states]);
  const defs = useMemo(() => (index ? stationDefs(index) : []), [index]);
  const stations = useMemo(() => (defs.length ? defs.map((d) => stationView(d, states[d.id as StationId], givesLine)) : null), [defs, states]);
  const lists = useMemo(() => (packs.index ? pickLists(packs.index, tied) : []), [packs.index, tied]);
  const lodgers = useMemo(() => lodgersOf(lists, flags, tied, CHAPTER_ORDER), [lists, flags, tied]);
  const pick = useMemo(() => openPick(lists, flags, tied, CHAPTER_ORDER), [lists, flags, tied]);
  const day = utcDay(at);
  const seats = useMemo(() => seated(lodgers, campaign.seed, day), [lodgers, campaign.seed, day]);

  // who moved in is in the flags, so a first visit does not have to wait for the packs
  const settled = useMemo(() => tied.filter((id) => flags[id]?.bunk !== undefined).map((chapterId) => ({ chapterId })), [tied, flags]);
  const [caughtUp, setCaughtUp] = useState(!syncing);
  if (!caughtUp && !syncing) setCaughtUp(true);
  const present = useMemo(() => (!caughtUp ? null : { levels, timers, lodgers: settled }), [caughtUp, levels, timers, settled]);
  const { seen, mark } = useSeen(present, at);
  const unread = useMemo(() => (seen ? unreadDockets(timers, seen.dockets, at) : []), [timers, seen, at]);
  const rows = useMemo(
    () => errandRows({ heroes: heroes.map((h) => h.memberId), meId: me.id, timers, bunkroom: levels.bunkroom, at }),
    [heroes, me.id, timers, levels.bunkroom, at],
  );
  const names = useMemo(() => (index ? namesFromContent(index) : undefined), [index]);
  const view = useMemo<RpgPartyView>(() => ({ meId: me.id, heroes: heroes.map((h) => ({ memberId: h.memberId, name: h.name, look: h.look })) }), [heroes, me.id]);
  const purse = useMemo<Part>(() => ({ ...mats, shells }), [mats, shells]);

  // ---- contributions
  const latest = useRef({ plaques, yarn, campaign });
  latest.current = { plaques, yarn, campaign };
  const built = useCallback((stationId: StationId, level: number | undefined): void => {
    if (!level) return;
    const l = latest.current;
    void tellBuilt(rpg, { stationId, level, by: byOf(plaquesFor(l.plaques, stationId, level)), me: me.id, chapterId: l.campaign.chapterId, yarn: l.yarn });
  }, [me.id]);
  const finish = useCallback((stationId: StationId, r: PutResult): PutResult => {
    if (r.k === 'in') {
      void rpgMoments.dayDone('rpg-lodge');
      built(stationId, r.leveledTo);
    } else toast(r.k === 'unknown' ? say(T.dropped) : r.reason === 'short' ? say(T.short) : rpgErrorLine(r.reason), { key: 'rpg-lodge.put' });
    return r;
  }, [built]);
  const settleNote = useCallback(async (): Promise<void> => {
    const r = await settlePending(rpg, devicePending, me.id);
    if (r) finish(r.stationId, r);
  }, [finish, me.id]);
  // one attempt per return of the signal; the same key is never paid twice
  useEffect(() => { if (online) void settleNote(); }, [online, settleNote]);
  const put = useCallback(async (stationId: StationId, part: Part): Promise<PutResult> => {
    // an unanswered tap comes first: it may be the very same one
    const before = await settlePending(rpg, devicePending, me.id);
    if (before) return finish(before.stationId, before);
    return finish(stationId, await putIn(rpg, devicePending, { memberId: me.id, stationId, part }));
  }, [finish, me.id]);
  const settle = useCallback(async (stationId: StationId, next: number): Promise<void> => {
    const { leveledTo } = await setInPlace(rpg, stationId, next);
    built(stationId, leveledTo);
  }, [built]);

  // ---- dockets
  // the news of a claim is told once the claimed document is here, wherever this phone has gone since
  const claimedHere = useRef(new Set<string>());
  const claim = useCallback(async (timerId: string): Promise<boolean> => {
    claimedHere.current.add(timerId);
    try {
      const bundle = await rpg.claimTimer(timerId);
      if (!bundle) claimedHere.current.delete(timerId);
      return bundle !== null;
    } catch (err) {
      claimedHere.current.delete(timerId);
      throw err;
    }
  }, []);
  useEffect(() => {
    for (const timer of timers) {
      if (timer.status !== 'claimed' || !claimedHere.current.delete(timer.id)) continue;
      const errand = errandById(index, payloadOf(timer).errandId)?.name;
      void tellBack({ rpg, moments: rpgMoments, links: rpgLinks }, {
        timer, me: me.id, hero: nameOf(timer.ownerId), chapterId: campaign.chapterId, ...(errand ? { errand } : {}),
      }).catch((err: unknown) => { if (!(err instanceof RpgError)) throw err; });
    }
  }, [timers, index, me.id, nameOf, campaign.chapterId]);

  const [builtNews, setBuiltNews] = useState(false);
  const fresh = levelNews(seen, levels).length > 0;
  useEffect(() => { if (fresh) setBuiltNews(true); }, [fresh]);

  const lodge: Lodge = {
    campaign, party, meId: me.id, at, online, index, core, packs, levels, stations, plaques, timers, rows, unread, flags, lodgers, seats, pick, view, hero, nameOf,
    mine: purse, put, settle, claim, builtNews: builtNews || fresh, seen, mark, ...(names ? { names } : {}),
  };
  return <Ctx value={lodge}>{children}</Ctx>;
}

/** Local clock time of an errand's end, "tomorrow" when it falls on another day. */
export function backLine(at: number, nowAt: number): string {
  const time = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(at);
  const day = (ms: number): string => new Date(ms).toDateString();
  return say(day(at) === day(nowAt) ? T.backToday : T.backTomorrow, { time });
}
