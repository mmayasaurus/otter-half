// Flags: a place the two of you already put right would like to show you something. Pure.
import { pickWeighted, rollKey } from '@/kits/rpg-engine';
import type { Id, YarnEntry } from '@/kits/rpg-engine';
import type { QuestDoc } from '@/kits/rpg-save';
import { isVisitId } from './errands';
import { advanced } from './evidence';
import type { FlagsOf, Visit } from './model';
import { allHold } from './normalize';

export const MAX_UP = 2;
export const PER_WEEK = 2;
/** A scene may come round again after this long. */
export const REST_MS = 56 * 86_400_000;

export const visitId = (v: Pick<Visit, 'regionId' | 'sceneId'>, k: number): Id => `tend.${v.regionId}.${v.sceneId}.${k}`;
export function parseVisitId(id: Id): { regionId: Id; sceneId: Id; k: number } | null {
  const [head, regionId, sceneId, k] = id.split('.');
  return head === 'tend' && regionId && sceneId ? { regionId, sceneId, k: Number(k) || 1 } : null;
}

const visitDocs = (quests: readonly QuestDoc[]): QuestDoc[] => quests.filter((q) => isVisitId(q.questId));
/** Up on the slate: never more than two, the ones that went up first. */
export const flagsUp = (quests: readonly QuestDoc[]): QuestDoc[] => visitDocs(quests).filter((q) => q.state === 'active')
  .sort((a, b) => a.startedAt - b.startedAt || (a.questId < b.questId ? -1 : 1)).slice(0, MAX_UP);

export interface RaiseCtx {
  visits: readonly Visit[]; quests: readonly QuestDoc[]; tied: readonly Id[]; flagsOf: FlagsOf;
  seed: string; now: number; week: string; weekOf(at: number): string;
}

/** The ids of the flags to put up now. Two phones asking in the same week get the same answer. */
export function planRaise(ctx: RaiseCtx): Id[] {
  const docs = visitDocs(ctx.quests);
  const up = docs.filter((q) => q.state === 'active').map((q) => parseVisitId(q.questId)).filter((x) => x !== null);
  const raised = docs.filter((q) => ctx.weekOf(q.startedAt) === ctx.week).length;
  const room = Math.min(MAX_UP - up.length, PER_WEEK - raised);
  const offered = new Map<Id, { k: number; last: number }>();
  for (const q of docs) {
    const p = parseVisitId(q.questId);
    if (!p) continue;
    const was = offered.get(p.sceneId);
    offered.set(p.sceneId, { k: Math.max(was?.k ?? 0, p.k), last: Math.max(was?.last ?? 0, q.doneAt ?? Infinity) });
  }
  const open = ctx.visits.filter((v) => ctx.tied.includes(v.chapterId) && allHold(v.requires, ctx.flagsOf, v.chapterId))
    .toSorted((a, b) => (a.sceneId < b.sceneId ? -1 : 1));
  const out: Id[] = [];
  for (let i = 0; i < room; i++) {
    const waving = new Set(up.map((u) => u.regionId));
    const free = open.filter((v) => !up.some((u) => u.sceneId === v.sceneId));
    const fresh = free.filter((v) => !offered.has(v.sceneId));
    const again = free.filter((v) => !v.once && ctx.now - (offered.get(v.sceneId)?.last ?? Infinity) >= REST_MS);
    const pool = fresh.length ? fresh : again;
    if (!pool.length) break;
    const elsewhere = pool.filter((v) => !waving.has(v.regionId));
    const pick = pickWeighted(ctx.seed, rollKey('tend', ctx.week, raised + i, 'party', 'pick'), elsewhere.length ? elsewhere : pool);
    const id = visitId(pick, (offered.get(pick.sceneId)?.k ?? 0) + 1);
    out.push(id);
    up.push({ regionId: pick.regionId, sceneId: pick.sceneId, k: 1 });
  }
  return out;
}

/** The entry that says somebody has been there since the flag went up. */
export function visitedBy(quest: QuestDoc, yarn: readonly YarnEntry[]): YarnEntry | undefined {
  const p = parseVisitId(quest.questId);
  return p ? yarn.find((e) => e.kind === 'run.scene' && e.data['defId'] === p.sceneId && e.at >= quest.startedAt && advanced(e)) : undefined;
}
