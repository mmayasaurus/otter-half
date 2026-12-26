// The Ropewalk: contributions add up from both phones, and whoever tips the scale raises the station.
import type { Id } from '@/kits/rpg-engine';
import type { BatchOp } from '@/core/sdk';
import { payShells } from './buy';
import { DOC_V, STATION_IDS } from './constants';
import { canAfford, cleanCost, loadContent, matOps, myId } from './ctx';
import type { Ctx } from './ctx';
import { RpgError } from './errors';
import { checkKey } from './store';
import { STRINGS, t } from './strings';
import type { PlaqueDoc, ReceiptDoc, RpgApi, StationDoc } from './types';

const MAX_LEVEL = 5;

/** What the next level still counts toward: 'shells' and material ids. Undefined at the top. */
export function nextCost(levels: readonly { shells: number; mats: Record<Id, number> }[], level: number): Record<Id, number> | undefined {
  const next = level < MAX_LEVEL ? levels[level - 1] : undefined;
  return next ? { ...(next.shells > 0 ? { shells: next.shells } : {}), ...next.mats } : undefined;
}
export const covers = (progress: Record<Id, number>, cost: Record<Id, number>): boolean =>
  Object.entries(cost).every(([id, n]) => (progress[id] ?? 0) >= n);

export function stationsApi(x: Ctx): Pick<RpgApi, 'contribute'> {
  const { store, env, read } = x;
  return {
    async contribute(stationId, part, key) {
      const me = myId(x);
      if (!STATION_IDS.includes(stationId)) throw new RpgError('invalid', `station "${stationId}"`);
      const receiptKey = checkKey(`plaque.${key}`);
      const shells = part.shells ?? 0;
      const mats = cleanCost(part.mats ?? {});
      if (!Number.isInteger(shells) || shells < 0) throw new RpgError('invalid', 'whole Shells');
      const c = await loadContent(x);
      const def = c.get<{ levels: { shells: number; mats: Record<Id, number> }[] }>('station', stationId);
      if (!def) throw new RpgError('not-available', 'no station plans yet');
      store.assertWritable();
      const known = store.get<ReceiptDoc>('receipts', receiptKey)?.state;
      const empty = shells === 0 && Object.keys(mats).length === 0;

      if (!empty && known !== 'done') {
        if (!canAfford(x, me, mats)) throw new RpgError('short');
        const paid = await payShells(x, { key: receiptKey, kind: 'plaque', shells, moduleId: 'rpg-lodge', itemRef: `${stationId}.${read.stationLevel(stationId) + 1}` });
        if (paid !== 'ok') throw new RpgError(paid);
        await store.tx<void>({
          derive: () => {
            const note = store.read<ReceiptDoc>('receipts', receiptKey);
            if (note?.data.state === 'done') return { ops: [], result: undefined };
            if (!canAfford(x, me, mats)) throw new RpgError('short');
            const at = env.now();
            const plaque: PlaqueDoc = {
              v: DOC_V.plaques, id: key, stationId, towardLevel: Math.min(MAX_LEVEL, read.stationLevel(stationId) + 1), by: me, at,
              ...(shells ? { shells } : {}), ...(Object.keys(mats).length ? { mats } : {}),
            };
            const adds: BatchOp[] = [];
            if (!store.get('stations', stationId)) adds.push(store.merge('stations', stationId, { v: DOC_V.stations, stationId, level: 1, progress: {}, builtAt: [] }));
            if (shells) adds.push(store.inc('stations', stationId, 'progress.shells', shells));
            for (const [id, n] of Object.entries(mats)) adds.push(store.inc('stations', stationId, `progress.${id}`, n));
            return {
              ops: [
                store.cas('receipts', receiptKey, { v: DOC_V.receipts, key: receiptKey, kind: 'plaque', at, by: me, state: 'done' } satisfies ReceiptDoc, note),
                ...matOps(x, me, mats, -1), ...adds, store.cas('plaques', key, plaque, undefined),
              ],
              result: undefined,
            };
          },
        });
      }

      const leveledTo = await store.tx<number | undefined>({
        derive: () => {
          const was = store.read<StationDoc>('stations', stationId);
          const level = was?.data.level ?? 1;
          const cost = nextCost(def.levels, level);
          if (!was || !cost || !covers(was.data.progress, cost)) return { ops: [], result: undefined };
          const progress = Object.fromEntries(Object.entries(was.data.progress).map(([id, n]) => [id, n - (cost[id] ?? 0)] as const).filter(([, n]) => n > 0));
          const to = (level + 1) as StationDoc['level'];
          return {
            ops: [store.cas('stations', stationId, { ...was.data, level: to, progress, builtAt: [...was.data.builtAt, env.now()] }, was)],
            result: to,
            after: () => x.moments.post('station', t('feed.station', { station: STRINGS[`station.${stationId}`], n: to }), {
              weight: 2, dedupeKey: `rpg.station.${stationId}.${to}`, link: x.links.lodge(stationId),
            }),
          };
        },
      });
      return leveledTo ? { leveledTo } : {};
    },
  };
}
