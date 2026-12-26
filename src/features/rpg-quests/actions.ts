// Everything the Slate writes. Payouts come first and carry a fixed key; the slate is wiped after. So a double tap, a second
// phone or an app closed half-way always ends the same: paid once, nothing left lying about.
import type { Bundle, Id, MemberId, YarnEntry } from '@/kits/rpg-engine';
import { XP_REWARD } from '@/kits/rpg-engine';
import { RpgError } from '@/kits/rpg-save';
import type { GrantReceipt, QuestDoc, RpgApi, RpgLinks, RpgMomentsApi } from '@/kits/rpg-save';
import { fileJobs, swapJob, topUp } from './draw';
import type { DrawCtx } from './draw';
import { currentIndex, handedBy, stepDone } from './errands';
import type { StepCtx } from './errands';
import { BOARD, PAIR, PAIR_ID } from './model';
import type { BoardDoc, DayKey, Errand, PairDoc } from './model';

/** The part of the data layer the Slate uses for its own two documents. `update` is read, change, compare-and-set. */
export interface Docs {
  update<T>(coll: string, id: string, fn: (cur: T | undefined) => T | undefined): Promise<unknown>;
  merge(coll: string, id: string, patch: unknown): Promise<unknown>;
}
export interface Desk { rpg: RpgApi; moments: RpgMomentsApi; links: RpgLinks; docs: Docs; me: MemberId }

const ODD = 'loot-odd-job';
const MIXED = 'loot-mats-mixed';
export const jobKey = (memberId: MemberId, seq: number): string => `job.${memberId}.${seq}`;
export const pairKey = (n: number): string => `pairjob.${n}`;
export const questKey = (questId: Id): string => `quest.${questId}`;
export const stepKey = (questId: Id, stepId: Id): string => `qstep.${questId}.${stepId}`;
export const bringKey = (questId: Id, stepId: Id): string => `bring.${questId}.${stepId}`;

// ---- my board -------------------------------------------------------------------------------------------------------

/** Chalks today's jobs in. Creates the board on the first visit. */
export const chalkIn = (desk: Desk, ctx: DrawCtx, firstSeq: number): Promise<unknown> =>
  desk.docs.update<BoardDoc>(BOARD, desk.me, (cur) => {
    const next = topUp(cur, desk.me, ctx, firstSeq);
    return next === cur ? undefined : next;
  });

/** Pays for one job, then takes it off the slate. Filing it again finds the first receipt and tidies up. */
export async function fileJob(desk: Desk, seq: number, level: number): Promise<GrantReceipt> {
  const receipt = await desk.rpg.grant({ xp: XP_REWARD.oddJob, loot: [{ tableId: ODD, level }] }, jobKey(desk.me, seq), { to: desk.me });
  await desk.docs.update<BoardDoc>(BOARD, desk.me, (cur) => (cur && fileJobs(cur, [seq])) ?? undefined);
  if (!receipt.duplicate) void desk.moments.firstTry('rpg-quests').catch(() => undefined);
  return receipt;
}

export interface Pile { receipts: GrantReceipt[]; error?: unknown }
/** One after another, in the order they stand. The first refusal stops it, and what was filed stays filed. */
export async function fileAll(desk: Desk, seqs: readonly number[], level: () => number, onEach?: (seq: number, r: GrantReceipt) => void): Promise<Pile> {
  const receipts: GrantReceipt[] = [];
  for (const seq of seqs) {
    try {
      const r = await fileJob(desk, seq, level());
      receipts.push(r);
      onEach?.(seq, r);
    } catch (error) {
      return { receipts, error };
    }
  }
  return { receipts };
}
/** Several receipts as one: what was paid just now, without what had been paid before. */
export function sumReceipts(all: readonly GrantReceipt[]): GrantReceipt | null {
  const fresh = all.filter((r) => !r.duplicate);
  const last = fresh.at(-1);
  if (!last) return null;
  const mats: GrantReceipt['mats'] = {};
  for (const r of fresh) {
    for (const [who, found] of Object.entries(r.mats)) {
      const pile = (mats[who] ??= {});
      for (const [id, n] of Object.entries(found)) pile[id] = (pile[id] ?? 0) + n;
    }
  }
  return {
    ...last, mats, xp: fresh.reduce((n, r) => n + r.xp, 0), level: { from: fresh[0]!.level.from, to: last.level.to }, unlocks: fresh.flatMap((r) => r.unlocks),
  };
}

export async function swap(desk: Desk, seq: number, ctx: DrawCtx): Promise<boolean> {
  let done = false;
  await desk.docs.update<BoardDoc>(BOARD, desk.me, (cur) => {
    const next = cur ? swapJob(cur, seq, ctx) : null;
    done = next !== null;
    return next ?? undefined;
  });
  return done;
}

// ---- the pair form --------------------------------------------------------------------------------------------------

/** Puts the form `next` up, unless somebody else already did or the present one is still open. */
export const pinPair = (desk: Desk, next: PairDoc, today: DayKey, replace = false): Promise<unknown> =>
  desk.docs.update<PairDoc>(PAIR, PAIR_ID, (cur) => {
    if (!cur) return next.n === 1 ? next : undefined;
    if (cur.n !== next.n - 1) return undefined;
    return replace || (cur.filed && today > cur.filed.day) ? next : undefined;
  });

/** Both halves are in: pays both, notes the act for each, and files the form under one name. */
export async function stampPair(desk: Desk, pair: PairDoc, i: { level: number; today: DayKey; at: number }): Promise<GrantReceipt> {
  const receipt = await desk.rpg.grant({ xp: XP_REWARD.oddJob, loot: [{ tableId: ODD, level: i.level }] }, pairKey(pair.n), { to: 'each' });
  await desk.moments.jointAct(`job.${pair.n}`, 'rpg-quests');
  await desk.docs.update<PairDoc>(PAIR, PAIR_ID, (cur) => (cur?.n === pair.n && !cur.filed ? { ...cur, filed: { day: i.today, at: i.at, by: desk.me } } : undefined));
  return receipt;
}
/** I have watched the stamp of this form come down. */
export const sawPair = (desk: Desk, n: number): Promise<unknown> => desk.docs.merge(BOARD, desk.me, { pairSeen: n });

// ---- errands --------------------------------------------------------------------------------------------------------

export const beginErrand = (desk: Desk, questId: Id): Promise<void> => desk.rpg.questStep(questId, 'start');

/** Ticks the present step if the save says it is done. Resolves with the step's id when it did. */
export async function tickErrand(desk: Desk, errand: Errand, quest: QuestDoc, ctx: StepCtx, online: boolean): Promise<Id | null> {
  if (quest.state === 'done') return null;
  const i = currentIndex(errand, quest);
  const done = i < 0 ? null : stepDone(errand, quest, i, ctx);
  if (!done) return null;
  const step = errand.steps[i]!;
  if (step.onDone) {
    if (!online) return null;
    await desk.rpg.grant(step.onDone, stepKey(errand.id, step.id), { to: 'each' });
  }
  await desk.rpg.questStep(errand.id, step.id, { by: done.by });
  return step.id;
}

/** False: not enough. The key is the errand's, so when both tap only one of the two pays. */
export async function bring(desk: Desk, errand: Errand, stepId: Id): Promise<boolean> {
  const step = errand.steps.find((s) => s.id === stepId);
  if (step?.goal.k !== 'bring') return false;
  if (!await desk.rpg.spendMaterials({ [step.goal.materialId]: step.goal.n }, bringKey(errand.id, stepId))) return false;
  await desk.rpg.questStep(errand.id, stepId);
  return true;
}

/** Hands an errand in for both. `line` is the feed line for the pair or for one of the two. */
export async function handIn(desk: Desk, errand: Errand, quest: QuestDoc, line: (by: MemberId | 'both') => string): Promise<GrantReceipt> {
  const by = handedBy(quest, desk.me);
  const last = errand.steps.at(-1)?.id ?? 'start';
  const receipt = await desk.rpg.grant(errand.give, questKey(errand.id), {
    to: 'each', yarn: { kind: 'errand', by, chapterId: errand.chapterId, data: { questId: errand.id, title: errand.title.slice(0, 60) } },
  });
  await desk.rpg.questStep(errand.id, last, { done: true });
  if (errand.rewardFlag) await desk.rpg.setFlag(errand.chapterId, errand.rewardFlag);
  if (!receipt.duplicate) {
    void desk.moments.post('errand', line(by), { weight: 1, dedupeKey: `rpg.side.${errand.id}`, link: errandPath(errand.id) }).catch(() => undefined);
  }
  return receipt;
}
export const errandPath = (questId: Id): string => `/f/rpg-quests/e/${encodeURIComponent(questId)}`;

// ---- flags ----------------------------------------------------------------------------------------------------------

/** Puts flags up and leaves the partner one line for the daily digest. */
export async function raiseFlags(desk: Desk, ids: readonly Id[], line: (questId: Id) => string): Promise<void> {
  for (const id of ids) await desk.rpg.questStep(id, 'up');
  if (ids[0]) await desk.moments.tell('flag-up', { link: desk.links.slate(), line: line(ids[0]) });
}

/**
 * Somebody has been there. `runReceipt`: what the scene itself paid; `null` when that is too long ago to know.
 * A scene that gave materials is not paid for twice.
 */
export async function closeVisit(desk: Desk, quest: QuestDoc, entry: YarnEntry, runReceipt: GrantReceipt | null, level: number): Promise<GrantReceipt | null> {
  const paid = runReceipt === null || Object.values(runReceipt.mats).some((m) => Object.values(m).some((n) => n > 0));
  const bundle: Bundle = { loot: [{ tableId: MIXED, level }] };
  const receipt = paid ? null : await desk.rpg.grant(bundle, quest.questId, { to: 'each' });
  await desk.rpg.questStep(quest.questId, 'visit', { by: entry.by === 'fray' ? desk.me : entry.by, done: true });
  return receipt;
}

/** Why something was refused, in the kit's own words; anything else is a fault and is thrown on. */
export const refusalOf = (err: unknown): RpgError['reason'] => {
  if (err instanceof RpgError) return err.reason;
  const name = (err as { name?: string } | null)?.name;
  if (name === 'OfflineError') return 'offline';
  if (name === 'ConflictError') return 'stale';
  throw err;
};
