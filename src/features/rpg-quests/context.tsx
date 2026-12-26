// Everything the Slate reads, gathered once per visit, and the small chores it does by itself: chalking today's jobs in,
// ticking steps that turned out to be done, folding up flags somebody has visited, and putting new ones out.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useFeatures } from '@/core/registry';
import { db, now, useConnection, useDoc, useMe, usePartner } from '@/core/sdk';
import { day, useToday } from '@/core/services';
import { toast } from '@/core/ui';
import { manifest, useContent } from '@/kits/rpg-content';
import type { ContentIndex, Id, MemberId, NodeKind, NpcDef } from '@/kits/rpg-engine';
import {
  COLLECTIONS, rpg, rpgErrorLine, rpgLinks, rpgMoments, useCounters, useFlags, useMaterials, useParty, useQuests, useReceipt, useReceipts, useYarn,
} from '@/kits/rpg-save';
import type { Campaign, PartyView, QuestDoc } from '@/kits/rpg-save';
import { namesFromContent } from '@/kits/rpg-ui';
import type { RpgNames, RpgPartyView } from '@/kits/rpg-ui';
import { REGION_LABELS } from '@/kits/rpg-art-world';
import { chalkIn, closeVisit, pinPair, raiseFlags, refusalOf, tickErrand } from './actions';
import type { Desk } from './actions';
import { devState } from './devday';
import { drawPair, topUp } from './draw';
import type { DrawCtx } from './draw';
import { isVisitId } from './errands';
import type { ActionCtx } from './errands';
import { countable, counterFor, halfIn, needsPartner, slotView } from './evidence';
import type { Evidence, Registered, SlotView } from './evidence';
import { DIGEST_LINE } from './lines';
import { BOARD, DOC_V, PAIR, PAIR_ID } from './model';
import type { BoardDoc, DayKey, Errand, FlagsOf, Job, JobSlot, PairDoc, Visit } from './model';
import { errandsOf, jobOf, jobsOf, visitsOf } from './normalize';
import { T, say, sayText } from './strings';
import { flagsUp, parseVisitId, planRaise, visitedBy } from './tending';

export interface Row { slot: JobSlot; view: SlotView; fresh: boolean }
export interface Slate {
  campaign: Campaign; party: PartyView; meId: MemberId; partnerId: MemberId | null;
  /** The Tender's name, or the member's while there is no Tender. */
  nameOf(id: MemberId): string;
  names?: RpgNames; view: RpgPartyView;
  /** Payouts, openings and answers need the server. */
  online: boolean;
  today: DayKey; index: ContentIndex | null;
  packs: 'loading' | 'ready' | 'missing'; coreMissing: boolean; retry(): void;
  flagsOf: FlagsOf; has: Registered; plays(kind: NodeKind): boolean;
  evidence: Evidence;
  board: BoardDoc | undefined; rows: Row[]; drawn: boolean; partnerBoard: BoardDoc | undefined;
  /** My board is on the server or in the queue, so small patches to it are safe. */
  saved: boolean;
  pair: PairDoc | undefined; pairJob: Job | undefined; halves: { mine: boolean; theirs: boolean };
  /** Forms filed between the two of us. */
  total: number;
  /** What this visit has already shown: jobs that chalked themselves in, ticks that were drawn, the first-days hint. */
  seen: Seen;
  quests: ReadonlyMap<Id, QuestDoc>; errands: Errand[]; visits: Visit[]; flags: QuestDoc[];
  step: Omit<ActionCtx, 'openRunId'>;
  draw: DrawCtx | null; desk: Desk; newer: boolean;
  regionName(id: Id): string;
  npc(id: Id | undefined): { art: Id; name: string } | null;
}

export interface Seen { chalked: Set<number>; ticked: Set<number>; chimed: boolean; hint?: boolean }

const Ctx = createContext<Slate | null>(null);
export function useSlate(): Slate {
  const slate = useContext(Ctx);
  if (!slate) throw new Error('useSlate outside of the Slate');
  return slate;
}

const DAY_MS = 86_400_000;
/** A run receipt shrinks to a stub after thirty days; from then on nobody can say what it held. */
const RECEIPT_MS = 29 * DAY_MS;
const PATIENCE_MS = 1500;
const PRACTICE = 'fx0';
const FLAG_CHAPTERS: readonly Id[] = [...manifest.chapters.map((c) => c.id), ...(import.meta.env.DEV ? [PRACTICE] : [])];

function useAllFlags(): FlagsOf {
  // a constant list, so the hooks always run in the same order
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const all = FLAG_CHAPTERS.map((id) => useFlags(id));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => (id: Id) => all[FLAG_CHAPTERS.indexOf(id)] ?? {}, all);
}

/** Core at once, the reached chapters when they are here, and whatever could be had when one is out of range. */
function useReached(ids: readonly Id[]): Pick<Slate, 'index' | 'packs' | 'coreMissing' | 'retry'> {
  const full = useContent(ids);
  const lost = full.status === 'missing' ? full.missing ?? [] : null;
  const rest = useContent(lost ? ids.filter((id) => !lost.includes(id)) : undefined);
  const { retry: again } = full;
  const { retry: more } = rest;
  const retry = useCallback(() => { more(); again(); }, [again, more]);
  return { index: full.index ?? rest.index, packs: full.status, coreMissing: full.status === 'missing' && rest.status === 'missing', retry };
}

/** The present device time, moved along by the day this tab pretends it is. */
const clock = (): number => now() + devState().shift * DAY_MS;

const quietly = (work: Promise<unknown>): void => {
  // a chore that is refused is simply done on the next look
  work.catch((err: unknown) => { refusalOf(err); });
};

export function SlateProvider({ campaign, children }: { campaign: Campaign; children: ReactNode }): ReactNode {
  const me = useMe();
  const partnerMember = usePartner();
  const party = useParty();
  const { online, syncing } = useConnection();
  // `syncing` is also true while a small write of mine is on its way, so it only counts right after the signal is back
  const [upToDate, setUpToDate] = useState(false);
  if (upToDate !== (online && (upToDate || !syncing))) setUpToDate(!upToDate);
  // on a phone that has never seen this slate, an empty cache is not an empty slate: give the server a moment
  const [patient, setPatient] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setPatient(true), PATIENCE_MS); return () => clearTimeout(timer); }, []);
  const realToday = useToday();
  const { features, loading: featuresLoading } = useFeatures();
  const [dev] = useState(devState);
  const today = dev.shift ? day.add(realToday, dev.shift) : realToday;

  const { linesTied, chapterId, seed } = campaign;
  const reached = useMemo(() => [...new Set([...linesTied, chapterId, ...(dev.practice ? [PRACTICE] : [])])], [linesTied, chapterId, dev.practice]);
  const tied = useMemo(() => (dev.practice ? [...linesTied, PRACTICE] : linesTied), [linesTied, dev.practice]);
  const chapterIndex = Math.max(0, ...manifest.chapters.filter((c) => reached.includes(c.id)).map((c) => c.index));
  const { index, packs, coreMissing, retry } = useReached(reached);

  const has = useMemo<Registered>(() => {
    const open = new Set(features.filter((f) => f.status !== 'hidden').map((f) => f.id));
    return (id) => open.has(id);
  }, [features]);
  const plays = useCallback((kind: NodeKind) => has(rpgLinks.parse(rpgLinks.run({ id: 'x', kind }))?.moduleId ?? ''), [has]);
  const flagsOf = useAllFlags();
  const counters = useCounters();
  const materials = useMaterials();
  const questDocs = useQuests();
  const quests = useMemo(() => new Map(questDocs.map((q) => [q.questId, q])), [questDocs]);

  // ---- content, in this feature's own shapes
  const jobs = useMemo(() => (index ? jobsOf(index) : []), [index]);
  const errands = useMemo(() => (index ? errandsOf(index) : []), [index]);
  const visits = useMemo(() => (index ? visitsOf(index) : []), [index]);
  const names = useMemo(() => (index ? namesFromContent(index) : undefined), [index]);

  // ---- the two documents of this feature
  const mine = useDoc<BoardDoc>(BOARD, me.id);
  const theirs = useDoc<BoardDoc>(BOARD, partnerMember?.id);
  const pairDoc = useDoc<PairDoc>(PAIR, PAIR_ID);
  const firstReceipt = useDoc(COLLECTIONS.receipts, `grant.job.${me.id}.1`);
  const newer = [mine.data, pairDoc.data].some((d) => d !== undefined && d.v > DOC_V);
  const pair = pairDoc.data;

  const partnerPlays = party.partner !== undefined && party.waitsForPartner;
  const draw = useMemo<DrawCtx | null>(() => (!index || packs === 'loading' || featuresLoading ? null : {
    seed, today, startOfToday: day.startOf(today), diff: (a, b) => day.diff(a, b), chapterIndex, jobs, countable: (j) => countable(j, has), needsPartner, partnerPlays,
    counterOf: (goal) => { const c = counterFor(goal); return c && counters[c]; },
  }), [index, packs, featuresLoading, seed, today, chapterIndex, jobs, has, partnerPlays, counters]);

  const settled = !mine.loading && !pairDoc.loading && !firstReceipt.loading && (mine.data !== undefined || upToDate || patient);
  // the same rule whether it is written or only shown, so an evening without a signal looks no different
  const lost = mine.data === undefined && firstReceipt.doc !== undefined;
  const board = useMemo(() => {
    if (newer || !settled || !draw) return mine.data;
    return topUp(mine.data, me.id, draw, lost ? 1 + Math.floor(now() / 1000) : 1);
  }, [newer, settled, draw, mine.data, me.id, lost]);
  // what stood here when I came in is simply there; everything after it is written while I watch
  const [freshFrom, setFreshFrom] = useState<number | null>(null);
  if (freshFrom === null && settled) setFreshFrom(mine.data?.seq ?? 1);

  // ---- evidence
  const startedAts = questDocs.filter((q) => q.state === 'active').map((q) => q.startedAt);
  const earliest = Math.min(day.startOf(today), ...(board?.jobs ?? []).map((s) => s.since), ...(pair ? [pair.since] : []), ...startedAts);
  const yarn = useYarn({ since: earliest - 1, limit: 2000 });
  const receipts = useReceipts({ kinds: ['exchange', 'pledge', 'upgrade'], since: earliest - 1 });
  const evidence = useMemo<Evidence>(() => ({ yarn, receipts, counters, index }), [yarn, receipts, counters, index]);
  const complete = packs === 'ready' && !featuresLoading;
  const rows = useMemo<Row[]>(() => (board?.jobs ?? []).map((slot) => ({
    slot, view: slotView(slot, jobOf(index, slot.jobId), { complete, has, ev: evidence, who: me.id }), fresh: slot.seq >= (freshFrom ?? Infinity),
  })), [board, index, complete, has, evidence, me.id, freshFrom]);

  const partnerId = partnerMember?.id ?? null;
  const step = useMemo<Slate['step']>(() => ({
    yarn, index, flagsOf, me: me.id, partner: partnerId, waitsForPartner: party.waitsForPartner, seed, materials, plays,
  }), [yarn, index, flagsOf, me.id, partnerId, party.waitsForPartner, seed, materials, plays]);

  const desk = useMemo<Desk>(() => ({ rpg, moments: rpgMoments, links: rpgLinks, docs: db, me: me.id }), [me.id]);
  const nameOf = useCallback((id: MemberId): string => {
    const hero = [party.me, party.partner].find((h) => h?.memberId === id);
    return hero?.name ?? (id === me.id ? me.name : partnerMember?.name ?? say(T.tender));
  }, [party.me, party.partner, me, partnerMember]);
  const view = useMemo<RpgPartyView>(() => ({
    meId: me.id, heroes: [party.me, party.partner].flatMap((h) => (h ? [{ memberId: h.memberId, name: h.name, look: h.look }] : [])),
  }), [me.id, party.me, party.partner]);
  const regionName = useCallback((id: Id): string =>
    (REGION_LABELS as Record<string, string>)[id] ?? index?.get<{ name: string }>('region', id)?.name ?? '', [index]);
  const npc = useCallback((id: Id | undefined) => {
    const def = id ? index?.get<NpcDef>('npc', id) : undefined;
    return def ? { art: def.art, name: def.name } : null;
  }, [index]);
  const flags = useMemo(() => flagsUp(questDocs), [questDocs]);
  const pairJob = pair ? jobOf(index, pair.jobId) : undefined;
  const pairKnown = pairJob !== undefined && countable(pairJob, has);
  // a form that was withdrawn with a half in it counts as complete
  const halves = useMemo(() => {
    if (!pair || !pairJob) return { mine: false, theirs: false };
    if (pair.filed) return { mine: true, theirs: true };
    const mineIn = halfIn(pair, pairJob, evidence, me.id);
    const theirsIn = partnerId !== null && halfIn(pair, pairJob, evidence, partnerId);
    const all = complete && !pairKnown && (mineIn || theirsIn);
    return { mine: mineIn || all, theirs: theirsIn || all };
  }, [pair, pairJob, pairKnown, evidence, me.id, partnerId, complete]);
  const total = (mine.data?.filed ?? 0) + (theirs.data?.filed ?? 0) + (pair ? pair.n - 1 + Number(Boolean(pair.filed)) : 0);
  const [seen] = useState<Seen>(() => ({ chalked: new Set(), ticked: new Set(), chimed: false }));

  // ---- chores
  const canWrite = upToDate && settled && !newer;
  const due = canWrite && draw !== null && board !== mine.data;
  useEffect(() => {
    if (due && draw) quietly(chalkIn(desk, draw, lost ? 1 + Math.floor(now() / 1000) : 1));
  }, [due, draw, desk, lost]);

  const pairGone = pair !== undefined && complete && !pair.filed && !pairKnown && !halves.mine && !halves.theirs;
  const pairNext = canWrite && draw !== null && party.partner !== undefined && (!pair || Boolean(pair.filed && today > pair.filed.day) || pairGone);
  useEffect(() => {
    if (!pairNext || !draw) return;
    const next = drawPair(pair, draw);
    if (next) quietly(pinPair(desk, next, today, pairGone));
  }, [pairNext, pairGone, pair, draw, desk, today]);

  const ticking = useRef(false);
  useEffect(() => {
    if (ticking.current || newer) return;
    ticking.current = true;
    const all = async (): Promise<void> => {
      for (const quest of questDocs) {
        const errand = quest.state === 'active' && !isVisitId(quest.questId) ? errands.find((e) => e.id === quest.questId) : undefined;
        // every tick changes the quests, which brings this effect back for the step after it
        if (errand) await tickErrand(desk, errand, quest, step, online);
      }
    };
    quietly(all().finally(() => { ticking.current = false; }));
  }, [questDocs, errands, step, online, desk, newer]);

  const raising = useRef('');
  useEffect(() => {
    if (!canWrite || packs !== 'ready' || featuresLoading || !has('rpg-story')) return;
    const at = clock();
    const ids = planRaise({ visits, quests: questDocs, tied, flagsOf, seed, now: at, week: day.weekKey(today), weekOf: (t) => day.weekKey(t) });
    const key = ids.join();
    if (!key || raising.current === key) return;
    raising.current = key;
    const line = (id: Id): string => sayText(DIGEST_LINE, { region: regionName(parseVisitId(id)?.regionId ?? '') });
    quietly(raiseFlags(desk, ids, line).catch((err: unknown) => { raising.current = ''; throw err; }));
  }, [canWrite, packs, featuresLoading, has, visits, questDocs, tied, flagsOf, seed, today, desk, regionName]);

  const slate: Slate = {
    campaign, party, meId: me.id, partnerId, nameOf, view, online, today, index, packs, coreMissing, retry, flagsOf, has, plays, evidence, board, rows,
    drawn: settled && draw !== null, partnerBoard: theirs.data, saved: mine.data !== undefined && !newer, pair, pairJob, halves, total, seen, quests, errands, visits, flags, step, draw, desk, newer, regionName, npc,
    ...(names ? { names } : {}),
  };
  return (
    <Ctx value={slate}>
      {children}
      {canWrite && questDocs.filter((q) => q.state === 'active' && isVisitId(q.questId)).map((q) => <VisitKeeper key={q.questId} quest={q} />)}
    </Ctx>
  );
}

/** Watches one flag until somebody has been there, then sees to the finds and folds it up. */
function VisitKeeper({ quest }: { quest: QuestDoc }): ReactNode {
  const { step, desk, party, names, meId, regionName } = useSlate();
  const entry = visitedBy(quest, step.yarn);
  const receipt = useReceipt(`run.${String(entry?.data['runId'] ?? '')}`);
  const busy = useRef(false);
  useEffect(() => {
    if (!entry || busy.current) return;
    const old = clock() - entry.at > RECEIPT_MS;
    if (!receipt && !old) return;
    busy.current = true;
    closeVisit(desk, quest, entry, receipt ?? null, party.level).then((r) => {
      const region = regionName(parseVisitId(quest.questId)?.regionId ?? '');
      const found = Object.entries(r?.duplicate ? {} : r?.mats[meId] ?? {}).map(([id, n]) => `${n} ${names?.material?.(id)?.toLowerCase() ?? id}`);
      if (found.length) toast(`${region}: ${found.join(', ')}`, { tone: 'adventure', key: quest.questId });
    }).catch((err: unknown) => { busy.current = false; refusalOf(err); });
  }, [entry, receipt, desk, quest, party.level, names, meId, regionName]);
  return null;
}

/** One thing at a time: `busy` names what is under way, and a refusal is told in the kit's words. */
export function useAct(): { busy: string | null; act(name: string, work: () => Promise<unknown>): Promise<boolean> } {
  const [busy, setBusy] = useState<string | null>(null);
  const lock = useRef(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const act = useCallback(async (name: string, work: () => Promise<unknown>): Promise<boolean> => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(name);
    try {
      await work();
      return true;
    } catch (err) {
      toast(rpgErrorLine(refusalOf(err)), { key: 'rpg-quests.refused' });
      return false;
    } finally {
      lock.current = false;
      if (alive.current) setBusy(null);
    }
  }, []);
  return { busy, act };
}
