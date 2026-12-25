// Once a day per phone: throw out what nobody can reach any more (spec 4.12). The database and the clock are
// passed in, so the 30-day rules can be tested.
import type { BatchOp, Doc } from '@/core/sdk';
import { hasInkRow, staleInk } from './strokes';
import type { InkDoc, InkRow, ItemData, WashDoc } from './types';
import { COLL, inkColl, washedItems } from './wash';
import { toItems } from './items';

export const DAY_MS = 86_400_000;
const PURGE_AFTER = 30 * DAY_MS;
const EMPTY_AFTER = 3_600_000;
const CHUNK = 100;

export interface TidyDeps {
  me: string;
  now(): number;
  fetch<T>(coll: string): Promise<Doc<T>[]>;
  batch(ops: BatchOp[]): Promise<void>;
  removeBlob(id: string): Promise<void>;
  /** A picture some keepsake shows outlives its pin. */
  keptBlob(id: string): boolean;
  /** False while a "no strokes" answer could simply mean "not downloaded". */
  caughtUp(): boolean;
}

export const inkRows = (docs: readonly Doc<InkDoc>[]): InkRow[] => docs.filter((d) => !d.locked && d.data).map((d) => ({ ...d.data, id: d.id }));

async function removeAll(deps: TidyDeps, coll: string, ids: readonly string[]): Promise<void> {
  for (let i = 0; i < ids.length; i += CHUNK) await deps.batch(ids.slice(i, i + CHUNK).map((id) => ({ op: 'del', coll, id })));
}

/** 1. Pins that were unpinned more than 30 days ago, with their ink and pictures. */
export async function purgeUnpinned(deps: TidyDeps): Promise<number> {
  const limit = deps.now() - PURGE_AFTER;
  const removeBlob = async (id: string): Promise<void> => {
    if (!deps.keptBlob(id)) await deps.removeBlob(id);
  };
  const old = toItems(await deps.fetch<ItemData>(COLL.items)).filter((i) => i.deletedAt !== undefined && i.deletedAt < limit);
  for (const item of old) {
    if (item.kind === 'doodle') {
      const coll = inkColl(item.id);
      await removeAll(deps, coll, (await deps.fetch<InkDoc>(coll)).map((d) => d.id));
      if (item.keepBlob) await removeBlob(item.keepBlob);
    }
    if (item.kind === 'photo') await removeBlob(item.blob);
    await deps.batch([{ op: 'del', coll: COLL.items, id: item.id }]);
  }
  return old.length;
}

/** 2. Doodles of mine that were opened and never drawn on. */
export async function purgeEmptyDoodles(deps: TidyDeps): Promise<number> {
  const limit = deps.now() - EMPTY_AFTER;
  const mine = toItems(await deps.fetch<ItemData>(COLL.items)).filter(
    (i) => i.kind === 'doodle' && i.by === deps.me && !i.gift && !i.pending && i.pinnedAt < limit && i.freshAt === i.pinnedAt,
  );
  let gone = 0;
  for (const item of mine) {
    if (!deps.caughtUp()) break;
    if (hasInkRow(await deps.fetch<InkDoc>(inkColl(item.id))) || !deps.caughtUp()) continue;
    await deps.batch([{ op: 'del', coll: COLL.items, id: item.id }]);
    gone++;
  }
  return gone;
}

/** 3. Strokes that can never be painted again, in the doodles that were opened anyway. */
export async function pruneInk(deps: TidyDeps, doodleIds: readonly string[]): Promise<number> {
  let gone = 0;
  for (const id of doodleIds) {
    const coll = inkColl(id);
    const ids = staleInk(inkRows(await deps.fetch<InkDoc>(coll)), deps.me, deps.now() - DAY_MS);
    await removeAll(deps, coll, ids);
    gone += ids.length;
  }
  return gone;
}

/** 4. Washes that were brought back long ago, or emptied pin by pin. */
export async function pruneWashes(deps: TidyDeps): Promise<number> {
  const limit = deps.now() - PURGE_AFTER;
  const [washes, items] = [await deps.fetch<WashDoc>(COLL.archive), toItems(await deps.fetch<ItemData>(COLL.items))];
  if (!deps.caughtUp()) return 0;
  const old = washes.filter(
    (w) => !w.pending && w.data && ((w.data.undoneAt !== undefined && w.data.undoneAt < limit) || (w.data.at < deps.now() - DAY_MS && washedItems(items, w.id).length === 0 && !w.data.undoneAt)),
  );
  await removeAll(deps, COLL.archive, old.map((w) => w.id));
  return old.length;
}

/** All four, each on its own feet: one that fails today is tried again tomorrow. */
export async function sweep(deps: TidyDeps, openedDoodles: readonly string[]): Promise<void> {
  for (const step of [purgeUnpinned, purgeEmptyDoodles, (d: TidyDeps) => pruneInk(d, openedDoodles), pruneWashes]) {
    try {
      await step(deps);
    } catch (error) {
      console.info('[us-board] tidying will continue another day:', error instanceof Error ? error.message : error);
    }
  }
}
