// Everything a screen of a scene reads, in one object (spec 3.2, 4.1 to 4.4, 4.13). Rules live in ./rules, writes in ./book.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { OfflineError, db, now, setPresence, useConnection, useDoc, useMe, usePartner, usePresence } from '@/core/sdk';
import { manifest, pickBanter, useContent } from '@/kits/rpg-content';
import type { ContentIndex, HeroLook, RegionDef, SceneDef } from '@/kits/rpg-engine';
import { checkBonus, pawsFor } from '@/kits/rpg-engine';
import { REGION_LABELS } from '@/kits/rpg-art-world';
import {
  COLLECTIONS, RpgError, TOGETHER_WAIT_MS, rpg, rpgErrorLine, rpgLinks, rpgMoments, togetherGate, useCampaign, useExpedition, useParty, useRun, useTogetherGate,
} from '@/kits/rpg-save';
import type { Campaign, PartyView, RunDoc } from '@/kits/rpg-save';
import type { RpgPartyView } from '@/kits/rpg-ui';
import { createBook, pagesOf } from './book';
import type { Ref } from './book';
import { useLive } from './live';
import type { LiveView } from './live';
import { chapterOf, ledger, makeFacts, newPage, plusOf } from './rules/outcome';
import type { Pips } from './rules/outcome';
import { swayNow } from './rules/vote';
import { heroName, seatName, walk } from './rules/walk';
import type { Walk } from './rules/walk';
import { readScript, tieupChapter } from './script';
import type { Script } from './script';
import { STRINGS } from './strings';
import { FRAY, PAGE_V, otherSeat, realCast, seatIn } from './types';
import type { Cast, Id, MemberId, PageDoc, Seat } from './types';

export const book = createBook({ db, rpg, moments: rpgMoments, now });

/** How a moment for two stands on this phone. `solo`: Fray has the other seat. `open`: nobody waits for anybody. */
export type Stance = { s: 'ready' | 'open' | 'released' | 'solo' } | { s: 'waiting'; until: number };

export interface Scene {
  ref: Ref; runId: string; run: RunDoc | undefined; /** The run can still be played. */ open: boolean;
  page: PageDoc; script: Script; walk: Walk; index: ContentIndex; cast: Cast; regionName: string;
  me: MemberId; seat: Seat | null;
  /** The other real partner of this page, while still on the Raft. */
  partner: MemberId | null; partnerName: string; partnerIn: boolean; inRun: MemberId[];
  stance(together: boolean): Stance;
  looks: Record<string, HeroLook | undefined>; party: RpgPartyView;
  pips: Pips | null; pipsAt(page: PageDoc): Pips; pawsMax: number; buffs: readonly Id[];
  camp: Campaign; star: string | undefined; sway: MemberId | null; ashore: boolean;
  live: LiveView; link: string; online: boolean;
  nameOf(id: Id): string;
}

export type NoticeKind = 'offline' | 'missing-chapter' | 'needs-update' | 'wet' | 'absent' | 'no-hero';
export type Loaded = { s: 'loading' } | { s: 'notice'; kind: NoticeKind; retry?(): void; title?: string } | { s: 'ready'; scene: Scene };

const chapterIds: Id[] = manifest.chapters.map((c) => c.id);
/** Scene ids start with their chapter's; the campaign's and the expedition's chapters are read as well, in case one does not. */
const guessChapter = (sceneId: Id): Id | undefined => [...chapterIds, 'fx0'].find((id) => sceneId.startsWith(`${id}-`));

/** Finds a page whose run can no longer say which chapter it is from. */
function useLostPage(runId: string, on: boolean): { chapterId: Id | null; done: boolean } {
  const [state, setState] = useState<{ chapterId: Id | null; done: boolean }>({ chapterId: null, done: false });
  useEffect(() => {
    if (!on) return undefined;
    let live = true;
    void (async () => {
      const ids = [...chapterIds, ...(import.meta.env.DEV ? ['fx0'] : [])];
      await Promise.allSettled(ids.map((id) => db.load(pagesOf(id))));
      const chapterId = ids.find((id) => db.get(pagesOf(id), runId)) ?? null;
      if (live) setState({ chapterId, done: true });
    })();
    return () => { live = false; };
  }, [runId, on]);
  return state;
}

function castOf(party: PartyView, expeditionId: string | undefined): Cast | null {
  const heroes = party.snapshot(expeditionId)?.heroes;
  if (!heroes || heroes.length !== 2) return null;
  return heroes.map(({ uid, build, stats }) => ({
    id: uid, name: build.name, calling: build.calling, origin: build.origin, temperaments: build.temperaments, traits: { ...build.traits }, plus: plusOf(stats, checkBonus),
  })) as Cast;
}

export function scriptFor(index: ContentIndex, sceneId: Id): Script | null {
  const def = index.get<SceneDef>('scene', sceneId);
  if (!def) return null;
  const fest = tieupChapter(index, sceneId)?.festivalSceneId;
  return readScript(def, index, fest && fest !== sceneId ? index.get<SceneDef>('scene', fest) : undefined);
}

export function useScene(runId: string): Loaded {
  const me = useMe();
  const raftPartner = usePartner();
  const { online } = useConnection();
  const presence = usePresence();
  const { campaign: camp, status } = useCampaign();
  const run = useRun(runId);
  const expeditionId = run && 'expeditionId' in run.origin ? run.origin.expeditionId : undefined;
  const itsExpedition = useExpedition(expeditionId); // without an id this is the one under way, which is not this run's
  const expedition = expeditionId ? itsExpedition : undefined;
  const party = useParty();
  const gate = useTogetherGate(runId);
  const ready = status === 'ready' && camp !== undefined && camp !== null;

  // ----- which chapter, and its content
  const lost = useLostPage(runId, ready && !run);
  const home = run ? guessChapter(run.defId) : lost.chapterId ?? undefined;
  const wanted = useMemo(
    () => [...new Set([home, expedition?.chapterId, home ? undefined : camp?.chapterId])].filter((id): id is Id => id !== undefined && id !== null),
    [home, expedition?.chapterId, camp?.chapterId],
  );
  const content = useContent(ready && (run || lost.chapterId) ? wanted : undefined);
  const index = ready && content.status === 'ready' && (run || lost.chapterId) ? content.index : null;
  const chapterId = !index ? null : run
    ? chapterOf({ sceneId: run.defId, index, campaignChapter: camp!.chapterId, ...(expedition ? { expeditionChapter: expedition.chapterId } : {}) })
    : lost.chapterId;

  // ----- the page
  const { data: page, loading } = useDoc<PageDoc>(pagesOf(chapterId ?? 'none'), chapterId ? runId : null);
  const script = useMemo(() => {
    const sceneId = page?.sceneId ?? run?.defId;
    return index && sceneId ? scriptFor(index, sceneId) : null;
  }, [index, page?.sceneId, run?.defId]);
  const partnerInRun = raftPartner !== null && presence.online && (presence.state.rpgRun === runId || presence.state.rpgStory === runId);

  const [failed, setFailed] = useState(0);
  const making = useRef(false);
  const facts = { party, camp, partnerInRun };
  const latest = useRef(facts);
  latest.current = facts;
  const canMake = Boolean(chapterId && index && script && run?.status === 'open' && !page && !loading && party.me && party.snapshot(expeditionId));
  useEffect(() => {
    if (!canMake || making.current || !script || !chapterId || !run) return;
    const cast = castOf(latest.current.party, expeditionId);
    if (!cast) return;
    making.current = true;
    const ref: Ref = { chapterId, runId };
    book.open(ref, () => newPage({
      runId, sceneId: script.sceneId, title: script.title, regionId: script.regionId, chapterId, at: now(), openedBy: me.id, cast,
      facts: makeFacts(script, chapterId, cast, {
        flags: (id) => db.get<{ flags: Record<string, number> }>(COLLECTIONS.flags, id)?.data?.flags ?? {},
        knacks: latest.current.camp?.knacks ?? [], linesTied: latest.current.camp?.linesTied ?? [],
        bothHere: latest.current.party.partnerHere || latest.current.partnerInRun,
      }),
    })).catch(() => setFailed((n) => n + 1)).finally(() => { making.current = false; });
  }, [canMake, script, chapterId, run, runId, expeditionId, me.id, failed === 0 || online]); // a failure waits for the signal
  const retryPage = useCallback(() => setFailed(0), []);

  const live = useLive(runId, partnerInRun);
  const star = camp?.stars.find((s) => s.chapterId === chapterId)?.name;
  const walked = useMemo(() => (page && script && index && camp && page.v <= PAGE_V ? walk(script, page, {
    banter: (setId, key) => pickBanter(index, setId, page.cast[0].temperaments, page.cast[1].temperaments, camp.seed, key),
    ...(star ? { star } : {}),
  }) : null), [page, script, index, camp, star]);

  // the kit takes its own note back once a run is done; two people reading on after the knot are still side by side
  useEffect(() => {
    setPresence({ rpgStory: runId });
    return () => setPresence({ rpgStory: null });
  }, [runId]);

  if (status === 'none') return { s: 'notice', kind: 'no-hero' };
  if (!ready) return { s: 'loading' };
  if (!run && !lost.done) return { s: 'loading' };
  if (!run && !lost.chapterId) return { s: 'notice', kind: online ? 'absent' : 'offline' };
  if (content.status === 'missing') {
    return { s: 'notice', kind: content.reason === 'offline' ? 'offline' : 'missing-chapter', retry: content.retry };
  }
  if (!index || !chapterId) return { s: 'loading' };
  if (!script) return { s: 'notice', kind: 'wet' };
  if (!page) {
    if (run?.status === 'open') {
      if (party.level > 0 && !party.me && party.seat === null) return { s: 'notice', kind: 'no-hero' };
      if (!online || failed > 0) return { s: 'notice', kind: 'offline', retry: retryPage, title: script.title };
      return { s: 'loading' };
    }
    return loading ? { s: 'loading' } : { s: 'notice', kind: 'absent' };
  }
  if (page.v > PAGE_V) return { s: 'notice', kind: 'needs-update' };
  if (!walked) return { s: 'loading' };
  if (walked.error) return { s: 'notice', kind: 'wet' };

  const { cast } = page;
  const seat = seatIn(cast, me.id);
  const real = realCast(cast);
  const partner = raftPartner && real.includes(raftPartner.id) ? raftPartner.id : null;
  const partnerName = seat ? seatName(cast, otherSeat(seat)) : raftPartner?.name ?? STRINGS.somebody;
  const start = expedition ? { paws: expedition.paws, grit: expedition.grit, tether: expedition.tether } : null;
  const pipsAt = (p: PageDoc): Pips => {
    const zero = { paws: 0, grit: 0, tether: 0 };
    return start ? (run?.status === 'open' ? ledger(p.marks, start) : start) : zero;
  };
  const open = run?.status === 'open';
  const looks: Scene['looks'] = {};
  if (party.me) looks[me.id] = party.me.look;
  if (party.partner && raftPartner) looks[raftPartner.id] = party.partner.look;
  const stance = (together: boolean): Stance => {
    if (real.length < 2) return { s: 'solo' };
    if (partner === null) return { s: 'released' };
    if (partnerInRun) return { s: 'ready' };
    if (run?.together) {
      const until = gate.until ?? run.waitUntil;
      return gate.state === 'released' || until === undefined || now() >= until ? { s: 'released' } : { s: 'waiting', until };
    }
    if (!together) return { s: 'open' };
    // a scene that forgot to say it is for two waits like one that did (4.6 rule 9)
    const until = page.at + TOGETHER_WAIT_MS;
    const g = togetherGate({ together: true, waitUntil: until }, { partnerHere: false, waitsForPartner: party.waitsForPartner, now: now() });
    return g.state === 'released' ? { s: 'released' } : { s: 'waiting', until };
  };
  const scene: Scene = {
    ref: { chapterId, runId }, runId, run, open, page, script, walk: walked, index, cast,
    regionName: (REGION_LABELS as Record<string, string>)[page.regionId] ?? index.get<RegionDef>('region', page.regionId)?.name ?? '',
    me: me.id, seat, partner, partnerName, partnerIn: partnerInRun, inRun: partnerInRun && raftPartner ? [me.id, raftPartner.id] : [me.id],
    stance, looks,
    party: { meId: me.id, heroes: cast.map((h, i) => ({ memberId: h.id, name: seatName(cast, i === 0 ? 'a' : 'b'), ...(looks[h.id] ? { look: looks[h.id]! } : {}), heldByFray: h.id === FRAY })) },
    pips: start ? pipsAt(page) : null, pipsAt, pawsMax: Math.max(expedition?.paws ?? 0, pawsFor((party.snapshot(expeditionId)?.heroes ?? []).map((h) => h.stats))), buffs: expedition?.buffs ?? [],
    camp: camp!, star, sway: swayNow(camp!.swayHeldBy, page.marks, page.pull), ashore: party.partnerAshore,
    live, link: run ? rpgLinks.run(run) : `/f/rpg-story/r/${encodeURIComponent(runId)}`, online,
    nameOf: (id) => heroName(cast, id) ?? (id === raftPartner?.id ? raftPartner.name : id === me.id ? me.name : STRINGS.somebody),
  };
  return { s: 'ready', scene };
}

// ----- buttons that need the server ------------------------------------------------------------------------------------

const PATIENCE = 4000;
export interface Act { busy: string | null; note: string | null; go(key: string, work: () => Promise<unknown>): void }
/** Runs one write at a time. After four seconds, or when it cannot be sent, the button comes back with a quiet line. */
export function useAct(): Act {
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const alive = useRef(true);
  const turn = useRef(0);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  const go = useCallback((key: string, work: () => Promise<unknown>): void => {
    const mine = ++turn.current;
    const settle = (line: string | null): void => {
      if (!alive.current || turn.current !== mine) return;
      setBusy(null);
      setNote(line);
    };
    setBusy(key);
    setNote(null);
    const timer = setTimeout(() => settle(STRINGS.signal), PATIENCE);
    Promise.resolve().then(work).then(() => settle(null), (err: unknown) => {
      settle(err instanceof RpgError && err.reason !== 'offline' ? rpgErrorLine(err.reason) : STRINGS.signal);
      if (import.meta.env.DEV && !(err instanceof RpgError) && !(err instanceof OfflineError)) console.warn('[rpg-story]', err);
    }).finally(() => clearTimeout(timer));
  }, []);
  return useMemo(() => ({ busy, note, go }), [busy, note, go]);
}
