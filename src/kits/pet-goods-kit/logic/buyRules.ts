// Purchase pre-checks and claim planning (spec 4.5). Pure.
import type { BuyFail, BuyFor, ItemDef, MemberId, PearlMode, Price } from '../types';
import type { OwnedDoc, Row } from './docs';
import { hasCopy } from './visibility';

export interface BuyCheck {
  def: ItemDef | undefined; variant?: string; for?: BuyFor; another?: boolean;
  me: MemberId; partner: MemberId | null;
  /** visible ownership for the buyer */
  visible: readonly Row<OwnedDoc>[];
  online: boolean;
  /** undefined = not known yet, treated as ask-first */
  pearlMode: PearlMode | undefined;
  /** this call carries the partner's yes */
  approved?: boolean;
  /** who the thing is for when an approved ask is being fulfilled (the proposer) */
  beneficiary?: MemberId;
  wallet: { shells: number; pearls: number };
}

export interface BuyPlan {
  for: BuyFor; price: Price;
  /** one entry per document to create */
  docs: { owner: MemberId | 'raft'; unique: boolean; stash: boolean }[];
}

export type BuyCheckResult = { ok: true; plan: BuyPlan } | { ok: false; reason: BuyFail };

const fail = (reason: BuyFail): BuyCheckResult => ({ ok: false, reason });

export function affordable(price: Price, wallet: { shells: number; pearls: number }): boolean {
  return wallet.shells >= (price.shells ?? 0) && wallet.pearls >= (price.pearls ?? 0);
}

/** How much more is needed, in the price's own currency. 0 when affordable. */
export function shortBy(price: Price, wallet: { shells: number; pearls: number }): number {
  return price.pearls !== undefined
    ? Math.max(0, price.pearls - wallet.pearls)
    : Math.max(0, (price.shells ?? 0) - wallet.shells);
}

/** The pre-check table, first failure wins. */
export function checkPurchase(c: BuyCheck): BuyCheckResult {
  const def = c.def;
  // 1. Is it sold at all?
  const price = def?.price;
  if (!def || !price || def.rarity === 'treasure') return fail('not-for-sale');
  const pearl = price.pearls !== undefined;
  if (!pearl && price.shells === undefined) return fail('not-for-sale');
  if (c.variant !== undefined && !(def.variants ?? []).some((v) => v.id === c.variant)) return fail('not-for-sale');
  if (pearl && c.for === 'gift') return fail('not-for-sale');
  const giftableKind = def.kind === 'wearable' || def.kind === 'decor' || def.kind === 'blanket';
  if (c.for === 'gift' && (!giftableKind || def.duo)) return fail('not-for-sale');

  // 2. Who is it for?
  const target: BuyFor = def.duo ? 'raft' : c.for ?? 'me';
  if ((def.duo || target === 'gift') && !c.partner) return fail('unpaired');
  const self = c.beneficiary ?? c.me;
  const variant = c.variant ?? null;

  // 3. Already owned? (what the buyer can see)
  let docs: BuyPlan['docs'];
  if (def.duo) {
    if (hasCopy(c.visible, def.id, 'either')) return fail('owned');
    docs = def.kind === 'wearable'
      ? [{ owner: c.me, unique: true, stash: false }, { owner: c.partner as MemberId, unique: true, stash: false }]
      : [{ owner: 'raft', unique: true, stash: false }];
  } else if (target === 'gift') {
    if (def.kind === 'wearable' && hasCopy(c.visible, def.id, c.partner as MemberId, variant)) return fail('owned');
    docs = [{ owner: c.me, unique: false, stash: true }];
  } else if (def.kind === 'wearable') {
    if (hasCopy(c.visible, def.id, self, variant)) return fail('owned');
    docs = [{ owner: self, unique: true, stash: false }];
  } else if (def.kind === 'blanket') {
    if (hasCopy(c.visible, def.id, 'raft', variant) || hasCopy(c.visible, def.id, self, variant)) return fail('owned');
    docs = [{ owner: 'raft', unique: true, stash: false }];
  } else {
    const owner: MemberId | 'raft' = target === 'raft' ? 'raft' : self;
    const has = hasCopy(c.visible, def.id, owner, variant);
    if (has && !c.another) return fail('owned');
    docs = [{ owner, unique: !has, stash: false }];
  }

  // 4. The market needs a signal.
  if (!c.online) return fail('offline');
  // 5. Pearls in ask-first mode wait for the partner's yes (alone on the Raft there is nobody to ask).
  if (pearl && !c.approved && c.partner && (c.pearlMode ?? 'ask-first') === 'ask-first') return fail('needs-partner-ok');
  // 6. Funds.
  if (!affordable(price, c.wallet)) return fail('funds');
  return { ok: true, plan: { for: target, price: { ...price }, docs } };
}

/** Which targets the "For" control may offer for an item. */
export function buyTargets(def: ItemDef | undefined, paired: boolean): BuyFor[] {
  if (!def?.price || def.rarity === 'treasure') return [];
  if (def.duo) return ['raft'];
  const pearl = def.price.pearls !== undefined;
  const out: BuyFor[] = [];
  if (def.kind === 'blanket') out.push('raft');
  else if (def.kind === 'wearable') out.push('me');
  else out.push('me', 'raft');
  if (!pearl && paired && (def.kind === 'wearable' || def.kind === 'decor' || def.kind === 'blanket')) out.push('gift');
  return out;
}
