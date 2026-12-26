// Asking first for Pearl things (spec 4.6). Every change of state is a compare-and-set.
import type { Json } from '@/core/sdk';
import { itemName } from '../catalog';
import { askState, isAnswered, openAskFor, openAsks } from '../logic/askRules';
import { COLL, MAX_OPEN_ASKS } from '../logic/docs';
import type { AskDoc } from '../logic/docs';
import { S } from '../strings';
import type { BuyResult, GoodsCtx, PurchaseOpts } from '../types';
import type { Boot } from './boot';
import type { Cache } from './cache';
import type { GoodsDeps } from './deps';
import { isConflict, isOffline } from './errors';
import type { AskSide, CreateAsk, Purchases } from './purchase';

export const askKey = (id: string): string => `pet-goods-kit:ask:${id}`;

export interface Asks extends AskSide {
  answerAsk(id: string, answer: 'yes' | 'not-now', ctx?: GoodsCtx): Promise<BuyResult>;
  withdrawAsk(id: string): Promise<void>;
}

export function makeAsks(d: GoodsDeps, cache: Cache, boot: () => Boot, purchases: () => Purchases): Asks {
  const quiet = (what: string, job: Promise<unknown>): void => { job.catch((e: unknown) => d.report(what, e)); };

  /** Moves an ask from one of `from` to `to`; false when it was not in such a state any more. */
  async function move(id: string, ok: (a: AskDoc) => boolean, next: (a: AskDoc) => AskDoc): Promise<boolean> {
    let moved = false;
    await d.db.update<AskDoc>(COLL.asks, id, (cur) => {
      moved = cur !== undefined && ok(cur);
      return cur !== undefined && moved ? next(cur) : undefined;
    });
    return moved;
  }
  const stamp = (a: AskDoc, state: AskDoc['state'], me: string): AskDoc => ({ ...a, state, stateBy: me, stateAt: d.now() });

  const create: CreateAsk = async (itemId, opts: PurchaseOpts, pearls) => {
    const me = d.me();
    if (!me) return { ok: false, reason: 'offline' };
    const now = d.now();
    const same = openAskFor(cache.asks(), itemId, now, opts.variant);
    if (same) return { ok: false, reason: 'needs-partner-ok', askId: same.id };
    // three at a time; without an askId the caller knows nothing was sent
    const mine = openAsks(cache.asks(), now).filter((r) => r.data.by === me.id && !isAnswered(r.data, cache.shelf(me.id), d.catalog));
    if (mine.length >= MAX_OPEN_ASKS) return { ok: false, reason: 'needs-partner-ok' };
    const id = d.newId();
    const doc: AskDoc = { by: me.id, itemId, for: d.catalog[itemId]?.duo || opts.for === 'raft' ? 'raft' : 'me', pearls, at: now, state: 'open' };
    if (opts.variant) doc.variant = opts.variant;
    try {
      await d.db.set(COLL.asks, id, doc as unknown as Json, { ifRev: 0 });
    } catch (error) {
      if (isOffline(error)) return { ok: false, reason: 'offline' };
      throw error;
    }
    quiet('ask notice', d.notifyPartner({
      feature: opts.feature ?? 'pet-cove', kind: 'info', title: S.ask.notifyTitle(me.name, itemName(itemId, opts.variant)),
      body: S.ask.notifyBody(pearls), key: askKey(id), ...(opts.link ? { link: opts.link } : {}),
    }));
    return { ok: false, reason: 'needs-partner-ok', askId: id };
  };

  return {
    create,
    async close(itemId, variant, target, ownedIds) {
      const me = d.me()?.id;
      if (!me) return;
      const forIt = openAsks(cache.asks(), d.now()).filter(({ data: a }) => a.itemId === itemId && (a.variant ?? '') === (variant ?? '')
        && (target === 'raft' ? a.for === 'raft' : a.for === 'me' && a.by === me));
      for (const { id } of forIt) {
        if (await move(id, (a) => a.state !== 'approved', (a) => ({ ...stamp(a, 'approved', me), ownedIds }))) quiet('ask notice', d.clearNotice(askKey(id)));
      }
    },
    async answerAsk(id, answer, ctx = {}) {
      await boot().ready();
      const me = d.me()?.id;
      const ask = cache.asks().find((r) => r.id === id)?.data;
      if (!me || !ask) return { ok: false, reason: 'not-for-sale' };
      if (ask.by === me) throw new Error('Only your partner can answer your ask');
      const isOpen = (a: AskDoc): boolean => askState(a, d.now()) === 'open';
      if (!d.online()) return { ok: false, reason: 'offline' };
      try {
        if (answer === 'not-now') {
          await move(id, isOpen, (a) => stamp(a, 'later', me));
          quiet('ask notice', d.clearNotice(askKey(id)));
          return { ok: true, owned: [] };
        }
        if (!await move(id, isOpen, (a) => stamp(a, 'approving', me))) {
          return { ok: false, reason: cache.asks().find((r) => r.id === id)?.data.state === 'approved' ? 'owned' : 'not-for-sale' };
        }
      } catch (error) {
        if (isOffline(error) || isConflict(error)) return { ok: false, reason: 'offline' };
        throw error;
      }

      const mine = (a: AskDoc): boolean => a.state === 'approving' && a.stateBy === me;
      let result: BuyResult;
      try {
        result = await purchases().buyApproved(ask.itemId, {
          for: ask.for, ...(ask.variant ? { variant: ask.variant } : {}), ...ctx,
        }, { beneficiary: ask.by });
      } catch (error) {
        await move(id, mine, (a) => stamp(a, 'open', me));
        throw error;
      }
      const settled = result.ok || result.reason === 'owned';
      const ownedIds = result.ok ? result.owned.map((o) => o.id) : [];
      // Losing the signal here is safe: an `approving` ask counts as open again after ten minutes.
      quiet('ask state', move(id, mine, (a) => {
        const next = stamp(a, settled ? 'approved' : 'open', me);
        return ownedIds.length ? { ...next, ownedIds } : next;
      }));
      if (settled) quiet('ask notice', d.clearNotice(askKey(id)));
      if (result.ok) {
        quiet('ask answer', d.notifyPartner({
          feature: ctx.feature ?? 'pet-cove', kind: 'info', title: S.ask.yesTitle(itemName(ask.itemId, ask.variant)),
          key: `${askKey(id)}:yes`, ...(ctx.link ? { link: ctx.link } : {}),
        }));
      }
      return result;
    },
    async withdrawAsk(id) {
      await boot().ready();
      const me = d.me()?.id;
      if (!me) return;
      const moved = await move(id, (a) => a.by === me && askState(a, d.now()) === 'open', (a) => stamp(a, 'withdrawn', me));
      if (moved) quiet('ask notice', d.clearNotice(askKey(id)));
    },
  };
}
