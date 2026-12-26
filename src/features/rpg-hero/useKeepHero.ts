import { useEffect, useRef } from 'react';
import { db, useConnection, useDoc } from '@/core/sdk';
import { rpg, useOrders, useReceipt } from '@/kits/rpg-save';
import { DRAFTS } from './draft';
import { syncPlan } from './growth';
import type { World } from './saveReads';
import { giveMemento, mementoKey } from './swearIn';

/**
 * On my own sheet, quietly: a fourth skill for a loadout with room, Orders nobody has written, and whatever a signing that was cut
 * short left open. The background sync of the save kit already teaches a Tender the skills of a new level.
 */
export function useKeepHero(w: World): void {
  const { c, party, myHero, me, camp } = w;
  const orders = useOrders(me.id);
  const receipt = useReceipt(`grant.${mementoKey(me.id)}`);
  const { data: leftover } = useDoc(DRAFTS, me.id);
  const online = useConnection().online;
  const busy = useRef(false);
  const tried = useRef('');

  const plan = myHero ? syncPlan(c, myHero, party.level, orders) : {};
  const memento = myHero && !receipt && !myHero.equip.memento ? myHero.origin : null;
  const todo = JSON.stringify([plan, memento]);
  useEffect(() => {
    // the same plan twice means the first try did not take: the next visit may have more luck
    if (!online || busy.current || tried.current === todo || (!plan.hero && !plan.orders && !memento)) return;
    busy.current = true;
    tried.current = todo;
    const run = async (): Promise<void> => {
      if (plan.hero) await rpg.updateHero(plan.hero);
      if (plan.orders) await rpg.setOrders(plan.orders);
      if (memento) await giveMemento({ rpg, index: c, me: me.id, seed: () => camp?.seed }, memento);
    };
    run().catch((err: unknown) => console.warn('[rpg-hero] catching up waits for the next visit', err)).finally(() => { busy.current = false; });
    // `todo` stands for `plan` and `memento`, which are new objects on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online, todo]);
  useEffect(() => {
    if (myHero && leftover) void db.del(DRAFTS, me.id).catch(() => undefined);
  }, [leftover, me.id, myHero]);
}
