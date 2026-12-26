// Every write of this module, and the calls that go with it. No React: useNight.ts runs it with the app's data layer and
// the tests with two fake phones. Whatever happens once hangs on a compare-and-set that only one phone can win.
import { ConflictError } from '@/core/sdk';
import type { Doc, WriteOpts } from '@/core/sdk';
import type { MemberId } from '@/kits/rpg-engine';
import { COLLECTIONS, migrate, RpgError } from '@/kits/rpg-save';
import type { ExpeditionDoc, GrantReceipt, RewardReceipt, RpgApi, RpgMomentsApi, RunDoc } from '@/kits/rpg-save';
import { applyCamp, changeSide, settleCamp } from './camp';
import { dealNight, dealPrompt, MAX_SWAPS } from './deal';
import type { DealInput } from './deal';
import { answerId, isOpen, newAnswer, pairOf, readyToBlank, withDraft } from './keep';
import type { Pair, Written } from './keep';
import { ANSWERS, ASKS, DOC_V, DRAFTS, MODULE, NIGHTS } from './types';
import type { ActionId, AnswerDoc, CampResult, Draft, DraftsDoc, Gain, Keep, NightDoc, Seat, Stance } from './types';

export interface CampfireDb {
  get<T = unknown>(coll: string, id: string): Doc<T> | undefined;
  list<T = unknown>(coll: string): Doc<T>[];
  load(coll: string): Promise<void>;
  set<T = unknown>(coll: string, id: string, data: T, opts?: WriteOpts): Promise<unknown>;
  del(coll: string, id: string, opts?: WriteOpts): Promise<void>;
}
export interface CampfireDeps {
  db: CampfireDb;
  now(): number;
  newId(): string;
  me(): MemberId;
  rpg: Pick<RpgApi, 'finishRun' | 'say'>;
  moments: Pick<RpgMomentsApi, 'nodeDone' | 'jointAct' | 'firstTry' | 'waiting' | 'resolved' | 'bump'>;
}
export type Campfire = ReturnType<typeof createCampfire>;
export interface Banked { receipt: GrantReceipt; gains: Gain[] }
export interface SettleInput { picks: Partial<Record<Seat, ActionId>>; stances: Record<Seat, Stance> }

const TRIES = 4;
/** Written by a newer build: shown as "needs an update", never touched. */
export const isNewer = (night: Pick<NightDoc, 'v'>): boolean => night.v > DOC_V;
export const nightLink = (runId: string): string => `/f/${MODULE}/r/${encodeURIComponent(runId)}`;

export function createCampfire({ db, now, newId, me, rpg, moments }: CampfireDeps) {
  const night = (runId: string): NightDoc | undefined => db.get<NightDoc>(NIGHTS, runId)?.data ?? undefined;
  const all = <T>(coll: string): T[] => db.list<T>(coll).flatMap((d) => (d.locked || !d.data ? [] : [d.data]));
  const nights = (): NightDoc[] => all<NightDoc>(NIGHTS);
  const answers = (): AnswerDoc[] => all<AnswerDoc>(ANSWERS);
  const pair = (runId: string): Pair => pairOf(answers(), runId, me());
  const load = async (): Promise<void> => { await Promise.all([NIGHTS, ANSWERS, DRAFTS, ASKS].map((c) => db.load(c))); };

  /** Read, decide, compare-and-set. `fn` runs again on whatever the other phone wrote; null leaves the night as it is. */
  async function change(runId: string, fn: (n: NightDoc) => NightDoc | null): Promise<NightDoc | undefined> {
    for (let i = 0; i < TRIES; i++) {
      const doc = db.get<NightDoc>(NIGHTS, runId);
      if (!doc?.data || isNewer(doc.data)) return doc?.data ?? undefined;
      const next = fn(doc.data);
      if (!next) return doc.data;
      try {
        await db.set(NIGHTS, runId, next, { ifRev: doc.rev });
        return night(runId);
      } catch (err) {
        if (!(err instanceof ConflictError)) throw err;
      }
    }
    return night(runId);
  }

  /** The night of this run, dealt by whichever phone was first and never dealt again. */
  async function ensureNight(runId: string, deal: () => DealInput): Promise<NightDoc> {
    await load();
    const have = night(runId);
    if (have) return have;
    try {
      await db.set(NIGHTS, runId, dealNight(deal()), { ifRev: 0 });
    } catch (err) {
      if (!(err instanceof ConflictError)) throw err;
    }
    const got = night(runId);
    if (!got) throw new Error('a night that was just written is there');
    return got;
  }

  const settle = (runId: string, { picks, stances }: SettleInput): Promise<NightDoc | undefined> =>
    change(runId, (n) => (n.camp || n.kind !== 'camp' ? null : { ...n, camp: settleCamp(picks, stances) }));
  /** My side was filled in for me: I say what it is instead, once. */
  const speakUp = (runId: string, seat: Seat, action: ActionId): Promise<NightDoc | undefined> =>
    change(runId, (n) => { const camp = n.camp && changeSide(n.camp, seat, action); return camp ? { ...n, camp } : null; });

  /** Another question, while nobody has answered this one. */
  const swap = (runId: string, deal: () => DealInput): Promise<NightDoc | undefined> =>
    change(runId, (n) => {
      if (n.setAside.length >= MAX_SWAPS || answers().some((x) => x.runId === runId)) return null;
      const setAside = [...n.setAside, n.prompt.id];
      return { ...n, setAside, prompt: dealPrompt(deal(), setAside) };
    });

  // ---- answers

  const saveAnswer = (x: AnswerDoc): Promise<unknown> => db.set(ANSWERS, answerId(x.runId, x.memberId), x);
  const draftsDoc = (): Doc<DraftsDoc> | undefined => db.list<DraftsDoc>(DRAFTS).find((d) => d.createdBy === me() && d.data);
  const draftOf = (runId: string): Draft | undefined => draftsDoc()?.data.drafts[runId];
  async function saveDraft(runId: string, d: Draft | null): Promise<void> {
    const doc = draftsDoc();
    if (!doc && !d) return;
    if (!d && !doc!.data.drafts[runId]) return;
    await db.set<DraftsDoc>(DRAFTS, doc?.id ?? newId(), { v: DOC_V, drafts: withDraft(doc?.data.drafts ?? {}, runId, d) }, { private: true });
  }

  /** Works offline: the answer leaves when the phone is back in range. */
  async function seal(n: NightDoc, w: Written): Promise<void> {
    await saveAnswer(newAnswer(n, me(), w, now()));
    await saveDraft(n.runId, null);
  }
  /** Out from under the lid again, while theirs is not in. false: the lid was already lifting. */
  async function unseal(runId: string, draft: Draft): Promise<boolean> {
    const doc = db.get<AnswerDoc>(ANSWERS, answerId(runId, me()));
    if (!doc?.data || isOpen(pair(runId))) return false;
    try {
      await db.del(ANSWERS, doc.id, { ifRev: doc.rev });
    } catch (err) {
      if (err instanceof ConflictError) return false;
      throw err;
    }
    await saveDraft(runId, draft);
    return true;
  }

  /** Both are in. Only the phone that writes `lidAt` counts the evening and tells the Yarn. */
  async function liftLid(runId: string): Promise<boolean> {
    const doc = db.get<NightDoc>(NIGHTS, runId);
    if (!doc?.data || doc.data.lidAt !== undefined || isNewer(doc.data) || !isOpen(pair(runId))) return false;
    let won = false;
    await change(runId, (n) => {
      won = n.lidAt === undefined;
      return won ? { ...n, lidAt: now() } : null;
    });
    if (!won) return false;
    moments.bump('rpg.kettle');
    await rpg.say({ by: 'both', kind: 'kettle.answered', chapterId: doc.data.chapterId, data: { runId, prompt: doc.data.prompt.id } });
    await moments.resolved(`kettle.${runId}`);
    return true;
  }
  /**
   * I have looked under the lid. My half of the evening is the same one that finishing the camp together pays, and the
   * kit writes its receipt when the run ends: asked for earlier, `finishRun` would find it taken and refuse for good.
   * So on an open stop it waits for `collect`.
   */
  async function look(runId: string): Promise<RewardReceipt | null> {
    const p = pair(runId);
    if (!isOpen(p)) return null;
    if (p.mine.seenAt === undefined) await saveAnswer({ ...p.mine, seenAt: now() });
    if (db.get<RunDoc>(COLLECTIONS.runs, runId)?.data?.status !== 'done') return null;
    return moments.jointAct(`run.${runId}`, MODULE);
  }
  async function keep(runId: string, what: Keep): Promise<void> {
    const { mine } = pair(runId);
    // what burned stays burned
    if (mine && mine.keep !== 'burn') await saveAnswer({ ...mine, keep: what });
  }
  /** The one notice of this night, sent because somebody asked for it. */
  async function tell(runId: string): Promise<void> {
    const { mine } = pair(runId);
    if (!mine || mine.told) return;
    await saveAnswer({ ...mine, told: true });
    await moments.waiting('kettle', `kettle.${runId}`, nightLink(runId));
  }
  /** On every visit: my burnt words go once both have read them, and drafts of answered questions go too. */
  async function tidy(): Promise<void> {
    await load();
    for (const { runId, memberId } of answers().filter((x) => x.memberId === me())) {
      const p = pair(runId);
      if (readyToBlank(p) && memberId === me()) await saveAnswer({ ...p.mine!, text: '', extra: null });
      if (draftOf(runId)) await saveDraft(runId, null);
    }
  }

  // ---- the end of the stop

  function expeditionOf(run: RunDoc): ExpeditionDoc | null {
    if (!('expeditionId' in run.origin)) return null;
    const doc = db.get(COLLECTIONS.expeditions, run.origin.expeditionId);
    return doc?.data ? migrate<ExpeditionDoc>('expeditions', doc.data) : null;
  }
  const tookPart = (camp: CampResult | undefined, seats: Record<Seat, MemberId | null>): MemberId[] =>
    (['a', 'b'] as const).flatMap((s) => (camp?.[s].by === 'self' && seats[s] ? [seats[s]] : []));

  /** My share of a finished stop. Safe to ask for again: every part of it is keyed. */
  async function collect(runId: string, receipt: Pick<GrantReceipt, 'joint'>): Promise<RewardReceipt[]> {
    const got = [await moments.nodeDone(runId, MODULE)];
    if (receipt.joint || isOpen(pair(runId))) got.push(await moments.jointAct(`run.${runId}`, MODULE));
    got.push(await moments.firstTry(MODULE));
    return got;
  }

  /** Finishes the run for both. A second call, from either phone, gets the first receipt. */
  async function bank(run: RunDoc, seats: Record<Seat, MemberId | null>, o: SettleInput & { hasBuff(id: string): boolean }): Promise<Banked> {
    const once = async (): Promise<Banked> => {
      const n = await settle(run.id, o);
      const { patch, gains } = applyCamp(expeditionOf(run), n?.camp, o.hasBuff);
      const took = tookPart(n?.camp, seats);
      const receipt = await rpg.finishRun(run.id, {
        result: 'banked', bundle: {}, took: took.length ? took : [me()], ...(n?.camp ? { yarn: { combo: n.camp.comboId } } : {}), ...(patch ? { expedition: patch } : {}),
      });
      return { receipt, gains: receipt.duplicate ? [] : gains };
    };
    try {
      return await once();
    } catch (err) {
      if (err instanceof RpgError && err.reason === 'stale') return once();
      throw err;
    }
  }

  return { load, night, nights, answers, pair, ensureNight, settle, speakUp, swap, draftOf, saveDraft, seal, unseal, liftLid, look, keep, tell, tidy, bank, collect };
}
