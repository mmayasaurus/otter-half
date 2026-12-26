// Joins the kit's hooks with this module's documents, once per screen. What the screens read is one object: the road.
import { createContext, use, useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { db, now, setPresence, useCollection, useConnection, useDoc, useMe, usePartner, usePresence } from '@/core/sdk';
import { usePref } from '@/core/prefs';
import { useContent } from '@/kits/rpg-content';
import type { ConditionDef, ContentIndex, HeroLook, Id, ItemBaseDef, MapNode, MemberId } from '@/kits/rpg-engine';
import {
  COLLECTIONS, ROUTE_WAIT_MS, migrate, rpg, rpgLinks, rpgMoments, sealCtx, isTogether, useCampaign, useEquipped, useParty, useReachable, useSealedPair,
  useStations, useSteps, useTogetherGate,
} from '@/kits/rpg-save';
import type { Campaign, ExpeditionDoc, PartyView, ReachableView, RunDoc, StepsView, TogetherGateView } from '@/kits/rpg-save';
import { namesFromContent } from '@/kits/rpg-ui';
import type { RpgNames, RpgPartyView } from '@/kits/rpg-ui';
import { marksIn, outcomeNow, regroupedRun } from './data';
import type { Db, Deps } from './data';
import { conditionNumber, packExtras } from './logic/adapt';
import type { ChapterView } from './logic/adapt';
import { buttonFor, costOf, isCoin, pending, waysOf } from './logic/flow';
import type { ForkOutcome, NodeButton, Pending, Picks } from './logic/flow';
import { nodeOf, revealedTo } from './logic/map';
import { COLL, tripOf } from './logic/types';
import type { TripDoc, WaymarkDoc } from './logic/types';
import { SETS, say } from './strings';
import { hash32 } from '@/kits/rpg-engine';

/** What this module keeps on the device alone. */
export const PREFS = { list: 'rpg-expedition.list', forks: 'rpg-expedition.seen-forks', looks: 'rpg-expedition.looks', onward: 'rpg-expedition.onward', pockets: 'rpg-expedition.pockets-later' } as const;
/** Presence key: the expedition whose chart this phone has open. */
export const ON_MAP = 'rpg-expedition.map';
const NO_FORKS: string[] = [];

// `db` answers with documents of any shape; the narrow view in data.ts names the shape at each call
const appDb: Db = db as unknown as Db;

export interface Crew {
  me: MemberId; partner: MemberId | null;
  campaign: Campaign; party: PartyView; steps: StepsView; online: boolean; seats: Deps['seats'];
  /** Hero names: mine, and who holds the other end. Fray's when nobody else does. */
  myName: string; theirName: string;
  /** There is a partner with a Tender. */
  paired: boolean;
  nameOf(id: MemberId): string;
  lookOf(id: MemberId): HeroLook | undefined;
  view: RpgPartyView;
}

/** Everything about the two of us. null while the campaign is on its way. */
export function useCrew(): Crew | null {
  const person = useMe();
  const other = usePartner();
  const { campaign } = useCampaign();
  const party = useParty();
  const steps = useSteps();
  const { online } = useConnection();
  return useMemo(() => {
    if (!campaign) return null;
    const theirs = other && party.partner ? party.partner : undefined;
    const names: Record<MemberId, string> = {
      [person.id]: party.me?.name ?? person.name, ...(other ? { [other.id]: theirs?.name ?? other.name } : {}),
    };
    const heroes = [{ memberId: person.id, name: names[person.id]!, ...(party.me ? { look: party.me.look } : {}) },
      ...(other && theirs ? [{ memberId: other.id, name: theirs.name, look: theirs.look }] : [])];
    return {
      me: person.id, partner: theirs ? other!.id : null, campaign, party, steps, online,
      seats: { a: campaign.seats.a, b: campaign.seats.b },
      myName: names[person.id]!, theirName: theirs?.name ?? 'Fray', paired: Boolean(theirs),
      nameOf: (id) => names[id] ?? 'Fray',
      lookOf: (id) => (id === person.id ? party.me?.look : theirs?.look),
      view: { meId: person.id, heroes },
    };
  }, [person, other, campaign, party, steps, online]);
}

export function useRuns(): { runs: RunDoc[]; loading: boolean } {
  const { docs, loading } = useCollection(COLLECTIONS.runs);
  return useMemo(() => ({ runs: docs.map((d) => migrate<RunDoc>('runs', d.data)), loading }), [docs, loading]);
}
export function useTrips(): { trips: Record<string, TripDoc | undefined>; loading: boolean } {
  const { docs, loading } = useCollection<TripDoc>(COLL.trips);
  return useMemo(() => ({ trips: Object.fromEntries(docs.map((d) => [d.id, tripOf(d.id, d.data)])), loading }), [docs, loading]);
}
export function useExpeditions(): { exps: ExpeditionDoc[]; loading: boolean } {
  const { docs, loading } = useCollection(COLLECTIONS.expeditions);
  return useMemo(() => ({ exps: docs.map((d) => migrate<ExpeditionDoc>('expeditions', d.data)), loading }), [docs, loading]);
}
/** True once this phone has read everything the claims and the digest are made of. */
function useAllRead(): boolean {
  const list = [
    useCollection(COLLECTIONS.runs), useCollection(COLLECTIONS.receipts), useCollection(COLLECTIONS.items), useCollection(COLLECTIONS.yarn),
    useCollection(COLLECTIONS.expeditions), useCollection(COLL.trips), useCollection(COLL.waymarks),
  ];
  return !list.some((c) => c.loading);
}

export const useDeps = (crew: Crew, index: ContentIndex | null): Deps => {
  const { me, partner, online } = crew;
  const { a, b } = crew.seats;
  return useMemo(() => ({
    db: appDb, rpg, moments: rpgMoments, links: rpgLinks, now, online: () => online, me, partner, seats: { a, b },
    buffOf: (id: Id) => index?.get<ConditionDef>('condition', id),
  }), [me, partner, a, b, online, index]);
};

/** The art ids of what a hero wears, for the figures on the map. */
export function useGearArt(id: MemberId | null, index: ContentIndex | null): Id[] {
  const worn = useEquipped(id ?? '-');
  return useMemo(() => Object.values(worn).flatMap((i) => (i ? index?.get<ItemBaseDef>('item', i.baseId)?.art ?? [] : [])), [worn, index]);
}

export interface Road extends Crew {
  exp: ExpeditionDoc; trip: TripDoc; runs: RunDoc[]; marks: WaymarkDoc[]; ready: boolean;
  index: ContentIndex | null; names: RpgNames | undefined; content: 'loading' | 'ready' | 'missing';
  ch: ChapterView | null;
  /** The pack's name for this expedition, or "Leg 2 of 4". */
  title: string; subtitle: string;
  reach: ReachableView; ways: MapNode[]; run: RunDoc | undefined; gate: TogetherGateView;
  upTo: number; chartLevel: number; conditionReveal: number; picks: Picks; picksNow(): Picks;
  outcome: ForkOutcome | null;
  /** The two picks of the open stop are in, and this phone has not watched them open. */
  revealing: boolean; markRevealed(): void;
  outcomeLine: string | null;
  /** The last stop ended back at the Kettle and nobody has moved on. */
  regrouped: RunDoc | undefined; onward(): void;
  next: Pending | null;
  partnerOnMap: boolean;
  deps: Deps;
  costAt(n: MapNode): 0 | 1;
  buttonAt(nodeId: string): NodeButton | null;
}
const RoadContext = createContext<Road | null>(null);
export const RoadProvider = ({ road, children }: { road: Road; children: ReactNode }): ReactNode => <RoadContext value={road}>{children}</RoadContext>;
export function useRoadHere(): Road {
  const road = use(RoadContext);
  if (!road) throw new Error('rpg-expedition: outside of an expedition');
  return road;
}

export function titlesOf(exp: ExpeditionDoc, ch: ChapterView | null): { title: string; subtitle: string } {
  const long = { maxLen: 60 };
  const leg = ch ? say('leg', { n: exp.index + 1, total: Math.max(ch.legs, exp.index + 1) }) : say('title.map');
  return {
    title: exp.kind === 'far' ? leg.startsWith('Leg') ? say('switch.far') : leg : ch?.legTitles[exp.index] ?? leg,
    subtitle: !ch ? '' : exp.kind === 'far' ? say('sub.far', { region: ch.regionName }, long)
      : ch.index === 0 ? say('sub.prologue') : say('sub.chapter', { index: ch.index, title: ch.title }, long),
  };
}

/** A line of a set, the same on both phones. */
export const pickLine = (set: readonly string[], seed: string): string => set[hash32(seed) % set.length]!;

export function useRoad(crew: Crew, exp: ExpeditionDoc): Road {
  const { me, partner, party, steps, campaign } = crew;
  const { index, status: content } = useContent([exp.chapterId]);
  const { runs } = useRuns();
  const { data } = useDoc<TripDoc>(COLL.trips, exp.id);
  const trip = useMemo(() => tripOf(exp.id, data), [exp.id, data]);
  const { docs: markDocs } = useCollection<WaymarkDoc>(COLL.waymarks);
  const ready = useAllRead();
  const reach = useReachable(exp.id);
  const gate = useTogetherGate(exp.openRunId ?? '-');
  const stations = useStations();
  const presence = usePresence();
  const pair = useSealedPair<{ nodeId: string }>(sealCtx('route', exp.id, exp.at ?? 'start'), { runId: exp.id });
  const [forks, setForks] = usePref<string[]>(PREFS.forks, NO_FORKS);
  const [onward, setOnward] = usePref<string>(PREFS.onward, '');
  const deps = useDeps(crew, index);

  const ch = useMemo(() => packExtras(index, exp.chapterId), [index, exp.chapterId]);
  const names = useMemo(() => (index ? namesFromContent(index) : undefined), [index]);
  const picks = useMemo<Picks>(() => ({
    ...(pair.mine?.locked ? { mine: pair.mine.payload.nodeId } : {}), ...(pair.theirs ? { theirs: pair.theirs.nodeId } : {}),
    theirsByFray: pair.theirsByFray, bothLocked: pair.bothLocked,
  }), [pair]);
  const latest = useRef(picks);
  useEffect(() => { latest.current = picks; }, [picks]);

  const run = exp.openRunId ? runs.find((r) => r.id === exp.openRunId) : undefined;
  const chartLevel = stations['chart-table'].level;

  return useMemo(() => {
    const far = exp.kind === 'far';
    const outcome = outcomeNow({ me, partner }, exp, picks);
    const node = nodeOf(exp.map, exp.openNodeId);
    const ways = waysOf(exp);
    const conditions = [ch?.condition, ...exp.buffs.map((b) => index?.get<ConditionDef>('condition', b)).filter((c) => c?.kind === 'far-line')];
    const conditionReveal = conditionNumber(conditions, 'reveal');
    const upTo = revealedTo(exp, { chartLevel, buffs: exp.buffs, conditionReveal, seenTo: trip.seenTo });
    const who: Record<string, string> = outcome?.k === 'split' ? { winner: crew.nameOf(outcome.winner), other: crew.nameOf(outcome.other) } : {};
    const key = `${exp.id}.${node?.row ?? 0}`;
    const outcomeLine = !outcome ? null
      : outcome.k === 'agreed' ? pickLine(SETS.sync, key)
        : say(isCoin(trip.claims, outcome.row) ? 'reveal.coin' : 'reveal.turn', who);
    const costAt = (n: MapNode): 0 | 1 => costOf({ partnerHere: steps.freeNow, together: isTogether(n), far, paid: exp.paid.includes(n.id) });
    const stood = regroupedRun({ db: appDb }, exp);
    // a stop chosen and paid for is taken again without asking
    const paidHere = (id: string): boolean => exp.paid.includes(id);
    return {
      ...crew, exp, trip, runs, ready, index, names, content, ch, ...titlesOf(exp, ch), reach, ways, run, gate, upTo, chartLevel, conditionReveal, picks, picksNow: () => latest.current,
      marks: marksIn({ db: { list: () => markDocs } as unknown as Db }, exp.id),
      outcome, outcomeLine, revealing: Boolean(outcome && exp.openRunId && !forks.includes(exp.openRunId)),
      markRevealed: () => { if (exp.openRunId && !forks.includes(exp.openRunId)) setForks([...forks, exp.openRunId].slice(-20)); },
      regrouped: stood && onward !== stood.id ? stood : undefined,
      onward: () => { if (stood) setOnward(stood.id); },
      next: pending({ exp, chapter: ch ?? undefined, tied: campaign.linesTied.includes(exp.chapterId), follow: trip.follow, runs, returnTo: rpgLinks.expedition(exp.id) }),
      partnerOnMap: presence.online && presence.state[ON_MAP] === exp.id,
      deps, costAt,
      buttonAt: (nodeId) => {
        const n = nodeOf(exp.map, nodeId);
        if (!n) return null;
        const vote = paidHere(nodeId) ? {} : { ...(reach.myVote ? { myVote: reach.myVote } : {}), ...(reach.resolvesAt ? { resolvesAt: reach.resolvesAt } : {}) };
        return buttonFor({
          nodeId, ways: ways.map((w) => w.id), openNodeId: exp.openNodeId, joinPartner: Boolean(run && run.openedBy !== me && party.partnerHere),
          ...vote, partnerVoted: !paidHere(nodeId) && reach.partnerVoted,
          partnerMayPick: !paidHere(nodeId) && party.waitsForPartner && presence.online && now() < exp.forkSince + ROUTE_WAIT_MS,
          cost: costAt(n), banked: steps.banked, freeNow: steps.freeNow,
        });
      },
    };
  }, [crew, exp, trip, runs, markDocs, ready, index, names, content, ch, reach, run, gate, picks, forks, setForks, onward, setOnward, presence, deps,
    chartLevel, me, partner, party, steps, campaign]);
}

/** Tells the partner's phone that this chart is open here, so that nobody is sent a notice about what they can see. */
export function useOnMap(expId: string): void {
  useEffect(() => {
    setPresence({ [ON_MAP]: expId });
    return () => setPresence({ [ON_MAP]: null });
  }, [expId]);
}
