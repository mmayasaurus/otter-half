// What the transaction files share. Built once in kit.ts.
import type { ContentIndex, Id, MemberId, YarnEntry } from '@/kits/rpg-engine';
import type { BatchOp } from '@/core/sdk';
import { DOC_V } from './constants';
import type { Env } from './env';
import { RpgError } from './errors';
import type { HereTracker } from './here';
import type { RpgLinks } from './links';
import type { Selectors } from './selectors';
import type { Store } from './store';
import type { Campaign, Counter, RpgMoment, RpgMomentsApi, YarnDoc } from './types';
import { cleanYarnData } from './yarnKinds';

export interface Ctx {
  env: Env; store: Store; here: HereTracker; read: Selectors; links: RpgLinks;
  moments: RpgMomentsApi;
  emit(m: RpgMoment): void;
}

export function myId(x: Pick<Ctx, 'read'>): MemberId {
  const id = x.read.me();
  if (!id) throw new RpgError('not-available', 'no signed-in member');
  return id;
}

export function theCampaign(x: Pick<Ctx, 'store'>): { rev: number; data: Campaign; id: string; pending: boolean } {
  const snap = x.store.read<Campaign>('campaign', 'main');
  if (!snap) throw new RpgError('not-found', 'no campaign yet');
  return snap;
}

/** The content every rule needs: the core, every open chapter so far, and whatever else is asked for. */
export async function loadContent(x: Pick<Ctx, 'env' | 'store'>, also: readonly Id[] = []): Promise<ContentIndex> {
  await x.store.loadAll();
  const { chapters } = x.env.content;
  const here = chapters.find((c) => c.id === x.store.get<Campaign>('campaign', 'main')?.chapterId)?.index ?? 0;
  const ids = chapters.filter((c) => c.available && (c.index <= here || also.includes(c.id))).map((c) => c.id);
  try {
    return await x.env.content.load(ids);
  } catch (err) {
    throw new RpgError(x.env.online() ? 'not-available' : 'offline', err instanceof Error ? err.message : undefined);
  }
}

/** One Yarn line as a write. Append-only; ids sort by time. */
export function yarnOp(x: Pick<Ctx, 'env' | 'store'>, e: Omit<YarnEntry, 'id' | 'at'>): { id: string; op: BatchOp } {
  const id = x.env.newId();
  const doc: YarnDoc = { v: DOC_V.yarn, id, at: x.env.now(), by: e.by, kind: e.kind, chapterId: e.chapterId, data: cleanYarnData(e.data) };
  return { id, op: x.store.set('yarn', id, doc) };
}

/** "+n" on a document that may not exist yet: a creating merge first, but only while this phone has not seen it. */
export function countOps(x: Pick<Ctx, 'store'>, coll: 'mats' | 'codex' | 'flags' | 'stations', id: string,
  identity: Record<string, unknown>, field: string, by: number): BatchOp[] {
  const bump = x.store.inc(coll, id, field, by);
  return x.store.get(coll, id) ? [bump] : [x.store.merge(coll, id, { v: DOC_V[coll], ...identity }), bump];
}

export const counterOps = (x: Pick<Ctx, 'store'>, stat: Counter, by: number): BatchOp[] =>
  (by > 0 ? countOps(x, 'codex', `stat.${stat}`, { kind: 'stat', id: stat }, 'count', by) : []);

export const matOps = (x: Pick<Ctx, 'store'>, memberId: MemberId, mats: Record<Id, number>, sign: 1 | -1): BatchOp[] =>
  Object.entries(mats).filter(([, n]) => n > 0)
    .flatMap(([materialId, n]) => countOps(x, 'mats', `${memberId}.${materialId}`, { memberId, materialId }, 'n', sign * n));

/** Checks a price list: whole positive numbers. Entries of 0 are dropped. */
export function cleanCost(cost: Record<Id, number>): Record<Id, number> {
  const out: Record<Id, number> = {};
  for (const [id, n] of Object.entries(cost ?? {})) {
    if (!Number.isInteger(n) || n < 0) throw new RpgError('invalid', `cost of ${id}`);
    if (n > 0) out[id] = n;
  }
  return out;
}

export const canAfford = (x: Pick<Ctx, 'read'>, memberId: MemberId, cost: Record<Id, number>): boolean =>
  Object.entries(cost).every(([id, n]) => x.read.stock(memberId, id) >= n);
