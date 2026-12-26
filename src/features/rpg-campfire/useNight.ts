// The only file that talks to the kits' hooks about a night: what is there, who is here, and every tap that writes.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { db, newId, now, OfflineError, session, useCollection, useConnection, useDoc, useMe, usePartner, usePresence } from '@/core/sdk';
import { toast } from '@/core/ui';
import { manifest, useContent } from '@/kits/rpg-content';
import type { ConditionDef, HeroBuild, Id, MaterialDef } from '@/kits/rpg-engine';
import {
  COLLECTIONS, rpg, RpgError, rpgMoments, sealCtx, useCampaign, useExpedition, useFlags, useOrders, useParty, useReceipt, useRun, useSealedPair,
} from '@/kits/rpg-save';
import type { FlagsDoc, GrantReceipt, RewardReceipt, RunDoc } from '@/kits/rpg-save';
import { cleanName, namesFromContent } from '@/kits/rpg-ui';
import { readCamp } from './adapt';
import { applyCamp, otherSeat, previewAction } from './camp';
import { createCampfire, isNewer } from './campfire';
import { FALLBACK_CAMP, FRAY_BANTER } from './content/lines';
import type { DealInput } from './deal';
import { dealNight, effectiveKettle } from './deal';
import { isOpen, pairOf, toDraft } from './keep';
import type { Pair, Written } from './keep';
import { sayNames } from './say';
import { t } from './strings';
import { ANSWERS, ASKS, DRAFTS, NIGHTS } from './types';
import type { ActionId, AnswerDoc, Depth, Draft, DraftsDoc, Gain, Keep, NightDoc, PromptDef, Seat, Stance } from './types';

export const fire = createCampfire({
  db, newId, now, rpg, moments: rpgMoments,
  me: () => {
    const { me } = session.get();
    if (!me) throw new Error('the fire needs somebody at it');
    return me.id;
  },
});

const offline = (err: unknown): boolean => err instanceof OfflineError || (err instanceof RpgError && err.reason === 'offline');
/** Everything a tap can run into, said kindly. Nothing is lost: drafts and answers are on this phone already. */
function trouble(err: unknown): void {
  if (!offline(err)) console.warn('[rpg-campfire]', err);
  toast(t(offline(err) ? 'toast.offline' : 'toast.trouble'), { key: 'rpg-campfire.trouble' });
}

const noPrompts: PromptDef[] = [];
/** The 120 questions travel on their own: only a phone that deals a night needs them. */
let bank: PromptDef[] | null = null;
async function loadBank(): Promise<PromptDef[]> {
  if (!bank) {
    const [sparks, embers] = await Promise.all([import('./content/sparks'), import('./content/embers')]);
    bank = [...sparks.SPARKS, ...embers.EMBERS];
  }
  return bank;
}

/** Every night and every answer on this Raft, for the shelf and for one evening. */
export function useNights(): { nights: NightDoc[]; answers: AnswerDoc[]; loading: boolean; pair(runId: string): Pair } {
  const me = useMe();
  const n = useCollection<NightDoc>(NIGHTS);
  const a = useCollection<AnswerDoc>(ANSWERS);
  useEffect(() => { fire.tidy().catch((err: unknown) => { if (!offline(err)) console.warn('[rpg-campfire] tidy', err); }); }, []);
  return useMemo(() => {
    const answers = a.docs.flatMap((d) => (d.locked || !d.data ? [] : [d.data]));
    return { nights: n.docs.flatMap((d) => (d.data ? [d.data] : [])), answers, loading: n.loading || a.loading, pair: (runId) => pairOf(answers, runId, me.id) };
  }, [n, a, me.id]);
}

/** The newest older night with their answer in and none of mine. */
export function olderQuestion(nights: readonly NightDoc[], pair: (runId: string) => Pair, runId: string): NightDoc | undefined {
  return nights.filter((n) => n.runId !== runId && pair(n.runId).theirs && !pair(n.runId).mine).sort((x, y) => y.openedAt - x.openedAt)[0];
}

export interface Hero { name: string; build?: HeroBuild }
export type NightStatus = 'loading' | 'moved' | 'elsewhere' | 'no-hero' | 'missing' | 'needs-update' | 'ready';
export type NightView = ReturnType<typeof useNight>;

const collected = new Set<string>();
const sum = (rs: RewardReceipt[]): RewardReceipt => rs.filter((r) => !r.duplicate).reduce<RewardReceipt>(
  (all, r) => ({ shells: all.shells + r.shells, pearls: all.pearls + r.pearls, bondXp: all.bondXp + r.bondXp, duplicate: false, resting: all.resting || r.resting }),
  { shells: 0, pearls: 0, bondXp: 0, duplicate: false, resting: false },
);
const AWAY_FOR = 2500;

export function useNight(runId: string, kind: NightDoc['kind']) {
  const me = useMe();
  const partner = usePartner();
  const { online } = useConnection();
  const presence = usePresence();
  const { campaign } = useCampaign();
  const party = useParty();
  const run = useRun(runId);
  const all = useNights();
  const asks = useCollection<{ kettle?: Depth }>(ASKS);
  const drafts = useCollection<DraftsDoc>(DRAFTS);
  const { doc: nightDoc } = useDoc<NightDoc>(NIGHTS, runId);
  const night = nightDoc?.data;
  const runsRead = useCollection<RunDoc>(COLLECTIONS.runs);
  const receipt = useReceipt(`run.${runId}`);

  const expedition = useExpedition(run && 'expeditionId' in run.origin ? run.origin.expeditionId : 'none');
  const chapterId = night?.chapterId ?? expedition?.chapterId ?? /^(ch\d+)-/.exec(run?.defId ?? '')?.[1] ?? campaign?.chapterId ?? 'ch0';
  const chapter = manifest.chapters.find((c) => c.id === chapterId);
  const content = useContent([chapterId]);
  const regionId = night?.regionId ?? chapter?.regionId ?? FALLBACK_CAMP.regionId;
  useFlags(chapterId);

  // ---- who is at the fire
  const seat: Seat = party.seat ?? 'a';
  const other = otherSeat(seat);
  const partnerId = campaign?.seats[other] ?? null;
  const heroes = useMemo((): Record<Seat, Hero> => {
    const mine: Hero = { name: cleanName(party.me?.name ?? me.name) || me.name, ...(party.me ? { build: party.me } : {}) };
    const theirs: Hero = party.partner ? { name: cleanName(party.partner.name) || party.partner.name, build: party.partner } : { name: t('fray') };
    return seat === 'a' ? { a: mine, b: theirs } : { a: theirs, b: mine };
  }, [party.me, party.partner, me.name, seat]);
  const myStance = (useOrders(me.id)?.stance ?? 'steady') as Stance;
  const theirStance = (useOrders(partnerId ?? undefined)?.stance ?? 'steady') as Stance;
  const stances = { [seat]: myStance, [other]: party.partner && partnerId ? theirStance : 'steady' } as Record<Seat, Stance>;
  const partnerHere = Boolean(partnerId) && presence.online && presence.state.rpgRun === runId;
  /** Right after a reload the other phone takes a moment to say it is here. */
  const [awayLong, setAwayLong] = useState(false);
  useEffect(() => {
    setAwayLong(false);
    if (partnerHere) return undefined;
    const timer = setTimeout(() => setAwayLong(true), AWAY_FOR);
    return () => clearTimeout(timer);
  }, [partnerHere]);

  // ---- the night
  const open = run?.status === 'open';
  const kindFits = run ? (kind === 'camp' ? run.kind === 'camp' : run.kind === 'tieup' && run.status === 'done') : false;
  const [prompts, setPrompts] = useState<PromptDef[] | null>(bank);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (prompts || night) return;
    loadBank().then(setPrompts, (err: unknown) => { console.warn('[rpg-campfire] questions', err); setFailed(true); });
  }, [prompts, night, online]);
  const { index } = content;
  const canDeal = Boolean(run && kindFits && campaign && party.me && index && prompts) && !all.loading && !asks.loading;

  const depthOf = (id: string | null): Depth | undefined => asks.docs.find((d) => d.id === id)?.data?.kettle;
  const depth = effectiveKettle(depthOf(me.id), depthOf(partnerId));
  const seed = campaign?.seed ?? '';
  const deal = useCallback((): DealInput => {
    if (!run || !index) throw new Error('nothing to deal from yet');
    const opener: Seat = run.openedBy === campaign?.seats.b ? 'b' : 'a';
    const temps = (h: Hero): readonly Id[] => h.build?.temperaments ?? [];
    const own = index.all('prompt') as PromptDef[];
    return {
      seed, runId, kind, now: now(), chapterId, regionId,
      camp: kind === 'camp' ? readCamp({ camp: (id) => index.get('camp', id), banter: (id) => index.get('banter', id) }, run.defId, opener, { ...FALLBACK_CAMP, regionId }) : null,
      heroes: { a: { name: heroes.a.name, temps: temps(heroes.a) }, b: { name: heroes.b.name, temps: temps(heroes.b) } },
      fray: party.partner ? null : other, frayBanter: FRAY_BANTER,
      past: fire.nights().filter((n) => n.runId !== runId), answers: fire.answers(), depth,
      flag: (name, ch) => db.get<FlagsDoc>(COLLECTIONS.flags, ch ?? chapterId)?.data?.flags[name],
      lodgers: [], prompts: [...(bank ?? noPrompts), ...own], say: sayNames,
    };
  }, [run, index, campaign, seed, runId, kind, chapterId, regionId, heroes, party.partner, other, depth]);

  const [waitsForSignal, setWaits] = useState(false);
  const needsNight = canDeal && !night;
  useEffect(() => {
    if (!needsNight) return;
    if (!online) { setWaits(true); return; }
    let live = true;
    fire.ensureNight(runId, deal).then(
      () => { if (live) setWaits(false); },
      (err: unknown) => {
        if (!offline(err)) console.warn('[rpg-campfire] night', err);
        if (live) setWaits(true);
      },
    );
    return () => { live = false; };
  }, [needsNight, online, runId, deal]);
  /** What the night will most likely open with, for a phone that cannot write it yet. */
  const vignette = useMemo(() => (needsNight && waitsForSignal ? dealNight(deal()).vignette?.text ?? null : null), [needsNight, waitsForSignal, deal]);

  // ---- the two jobs
  const pickCtx = sealCtx('pick', runId, 'camp');
  const pick = useSealedPair<{ action: ActionId }>(pickCtx, { runId });
  const peek = useSealedPair<{ action: ActionId }>(pickCtx, { runId, open: true });
  const marker = useSealedPair<{ v: 1 }>(sealCtx('kettle', runId), { runId });
  const myPick = pick.mine?.locked ? pick.mine.payload.action : undefined;
  const theirPick = peek.theirsLocked && !peek.theirsByFray ? peek.theirs?.action : undefined;
  const settleInput = (mine = myPick): Parameters<typeof fire.settle>[1] => ({
    picks: { ...(mine ? { [seat]: mine } : {}), ...(theirPick ? { [other]: theirPick } : {}) }, stances,
  });
  const settleNow = (mine?: ActionId): void => { fire.settle(runId, settleInput(mine)).catch(trouble); };
  const camp = night?.camp;
  // both picks are in, or my pick is and nobody else is coming: whichever phone sees it settles the camp
  const ready = Boolean(open && night && !camp && online && myPick && (theirPick || (!partnerHere && awayLong)));
  const settling = useRef(settleNow);
  settling.current = settleNow;
  useEffect(() => { if (ready) settling.current(); }, [ready]);

  const hasBuff = (id: Id): boolean => index?.has('condition', id) ?? false;
  /** A stop off the path has nothing to pack; neither has one whose expedition already moved on. */
  const pockets = run && 'expeditionId' in run.origin ? expedition ?? null : null;
  const shown = useRef<{ key: string; gains: Gain[] }>({ key: '', gains: [] });
  if (camp && open && index) shown.current = { key: camp.comboId, gains: applyCamp(pockets, camp, hasBuff).gains };
  const gains = camp && shown.current.key === camp.comboId ? shown.current.gains : [];

  // ---- the Kettle
  const pair = all.pair(runId);
  const lidOff = isOpen(pair);
  useEffect(() => {
    if (!lidOff || !night || night.lidAt !== undefined || !online) return;
    fire.liftLid(runId).catch((err: unknown) => { if (!offline(err)) console.warn('[rpg-campfire] lid', err); });
  }, [lidOff, night, online, runId]);
  const older = olderQuestion(all.nights, all.pair, runId);
  const before = night && night.prompt.round > 1
    ? all.nights.filter((n) => n.runId !== runId && n.prompt.id === night.prompt.id && n.openedAt < night.openedAt).sort((x, y) => y.openedAt - x.openedAt)
      .map((n) => ({ night: n, pair: all.pair(n.runId) })).find((x) => x.pair.mine?.keep === 'keep' && x.pair.theirs?.keep === 'keep')
    : undefined;

  // ---- the end of the stop
  const [banked, setBanked] = useState<{ receipt: GrantReceipt; gains: Gain[] } | null>(null);
  const [reward, setReward] = useState<RewardReceipt>();
  const [banking, setBanking] = useState<'no' | 'busy' | 'waiting'>('no');
  const wasOpen = useRef(false);
  const [bankedByThem, setBankedByThem] = useState(false);
  const bankNow = async (): Promise<void> => {
    if (!run || !campaign) return;
    setBanking('busy');
    try {
      const got = await fire.bank(run, campaign.seats, { ...settleInput(), hasBuff });
      setBanked(got);
      setBanking('no');
    } catch (err) {
      setBanking(offline(err) ? 'waiting' : 'no');
      if (err instanceof RpgError && err.reason === 'stale' && fire.night(runId)) toast(t('toast.late'), { key: 'rpg-campfire.trouble' });
      else if (!offline(err)) trouble(err);
    }
  };
  const latestBank = useRef(bankNow);
  latestBank.current = bankNow;
  useEffect(() => { if (banking === 'waiting' && online && open) void latestBank.current(); }, [banking, online, open]);

  if (open) wasOpen.current = true;
  const partnerHero = heroes[other].name;
  useEffect(() => {
    if (open || !run || !wasOpen.current || banked || banking === 'busy') return;
    wasOpen.current = false;
    setBankedByThem(true);
    toast(t('banked.partner', { hero: partnerHero }), { key: `rpg-campfire.${runId}` });
  }, [open, run, banked, banking, partnerHero, runId]);
  // everybody collects their own share, on whichever visit first sees the stop finished
  const done = run?.status === 'done';
  const pays = kind === 'camp' && kindFits && done && receipt !== undefined && online;
  useEffect(() => {
    const key = `${me.id}.${runId}`;
    if (!pays || !receipt || collected.has(key)) return;
    collected.add(key);
    fire.collect(runId, receipt).then((rs) => setReward(sum(rs)), (err: unknown) => {
      collected.delete(key);
      if (!offline(err)) console.warn('[rpg-campfire] share', err);
    });
  }, [pays, receipt, runId, me.id]);

  // ---- what kind of screen this is
  const status = ((): NightStatus => {
    if (night && isNewer(night)) return 'needs-update';
    if (!run) return runsRead.loading ? 'loading' : 'moved';
    if (!kindFits) return 'elsewhere';
    if (!party.me) return campaign && !party.seat ? 'no-hero' : 'loading';
    if (!night && content.status === 'missing') return 'missing';
    if (!night && !(waitsForSignal && (vignette || kind === 'festival'))) return failed ? 'missing' : 'loading';
    return all.loading || drafts.loading ? 'loading' : 'ready';
  })();

  const act = {
    settle: settleNow,
    /** My job tonight. With nobody else here it is settled at once. */
    choose(action: ActionId): void {
      if (camp) { fire.speakUp(runId, seat, action).catch(trouble); return; }
      if (!open || !online) { toast(t('actions.offline'), { key: 'rpg-campfire.trouble' }); return; }
      pick.lock({ action }).then(() => { if (!partnerHere) settleNow(action); }).catch(trouble);
    },
    unchoose(): void { pick.unlock().catch(trouble); },
    swap(): void { fire.swap(runId, deal).catch(trouble); },
    saveDraft(d: Draft | null): void { fire.saveDraft(runId, d).catch(trouble); },
    seal(w: Written): void {
      if (!night) return;
      fire.seal(night, w).catch(trouble);
      if (open) marker.lock({ v: 1 }).catch((err: unknown) => { if (!offline(err)) console.warn('[rpg-campfire] marker', err); });
    },
    unseal(): void {
      if (!night || !pair.mine) return;
      fire.unseal(runId, toDraft(night.prompt, pair.mine)).then((ok) => {
        if (!ok) toast(t('toast.late'), { key: 'rpg-campfire.trouble' });
        else if (open) return marker.unlock();
        return undefined;
      }).catch(trouble);
    },
    tell(): void { fire.tell(runId).catch(trouble); },
    look(): void { fire.look(runId).catch((err: unknown) => { if (!offline(err)) console.warn('[rpg-campfire] look', err); }); },
    keep(what: Keep): void { fire.keep(runId, what).catch(trouble); },
    bank: (): void => { void bankNow(); },
  };

  return {
    status, runId, run, night, open: Boolean(open), done, regionId, chapterId, vignette: night?.vignette?.text ?? vignette, waitsForSignal: waitsForSignal && !night, online,
    me, partnerName: partner?.name ?? t('fray'), hasPartner: Boolean(partner), seat, other, heroes, fray: !party.partner, partnerHere, seed, party,
    names: useMemo(() => (index ? namesFromContent(index) : undefined), [index]),
    pick, camp, gains, pockets, preview: (action: ActionId): Gain => previewAction(pockets, action, hasBuff),
    buff: (id: Id): ConditionDef | undefined => index?.get<ConditionDef>('condition', id),
    supply: (id: Id): MaterialDef | undefined => index?.get<MaterialDef>('material', id),
    pair, draft: fire.draftOf(runId), older, before, nights: all.nights,
    banked, reward, banking, bankedByThem, receipt, act, retry: content.retry,
  };
}
