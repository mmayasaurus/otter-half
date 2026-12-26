// Things paid for in Shells. The wallet's keyed spend and the receipt's three states make every retry free.
import type { Bundle, MemberId } from '@/kits/rpg-engine';
import type { BatchOp } from '@/core/sdk';
import { DOC_V } from './constants';
import { myId } from './ctx';
import type { Ctx } from './ctx';
import { RpgError } from './errors';
import { checkBundle } from './bundle';
import { checkKey } from './store';
import type { ReceiptDoc, RpgApi } from './types';

/**
 * Takes the Shells for `key` exactly once: paying -> paid. 'short' removes the note; 'offline' leaves it, because the
 * spend may have landed, and asking again settles it.
 */
export async function payShells(
  x: Ctx, i: { key: string; kind: 'buy' | 'plaque'; shells: number; moduleId: string; itemRef: string },
): Promise<'ok' | 'short' | 'offline'> {
  const { store, env } = x;
  const me: MemberId = myId(x);
  const mark = (state: 'paying' | 'paid'): BatchOp => store.merge('receipts', i.key, {
    v: DOC_V.receipts, key: i.key, kind: i.kind, at: env.now(), by: me, state,
  });
  if (!env.online()) return 'offline';
  const known = store.get<ReceiptDoc>('receipts', i.key)?.state;
  if (known === 'paid' || known === 'done') return 'ok';
  if (!known) await store.plain([mark('paying')]);
  const paid = i.shells > 0 ? await x.moments.spendShells(i.shells, i.moduleId, i.itemRef, i.key) : 'ok';
  if (paid === 'ok') await store.plain([mark('paid')]);
  else if (paid === 'short') await store.plain([store.del('receipts', i.key)]);
  return paid;
}

export function buyApi(x: Ctx, grant: RpgApi['grant']): Pick<RpgApi, 'buy'> {
  const { store } = x;
  return {
    async buy({ key, shells, bundle, moduleId, itemRef }: { key: string; shells: number; bundle: Bundle; moduleId: string; itemRef: string }) {
      const id = checkKey(`buy.${key}`);
      checkKey(`grant.${id}.g`);
      if (!Number.isInteger(shells) || shells < 0) throw new RpgError('invalid', 'a price in whole Shells');
      checkBundle(bundle); // before any Shell moves
      await store.loadAll();
      store.assertWritable();
      if (!x.read.realMembers().length) throw new RpgError('not-available', 'a Tender first');
      const paid = await payShells(x, { key: id, kind: 'buy', shells, moduleId, itemRef });
      if (paid !== 'ok') return paid;
      try {
        const receipt = await grant(bundle, `${id}.g`);
        await store.plain([store.merge('receipts', id, { state: 'done' })]);
        return receipt;
      } catch (err) {
        if (err instanceof RpgError && err.reason === 'offline') return 'offline'; // paid: the next try only grants
        throw err;
      }
    },
  };
}
