// Giving materials: a small saga with a journal, because the kit has no single call that moves materials between partners.
// Both transactions are idempotent by key, so a delivery can be taken up again from any point and lands exactly once.
import type { GrantReceipt } from '@/kits/rpg-save';
import type { Bundle, Id, MemberId } from '@/kits/rpg-engine';

export const DELIVERIES = 'rpg-gear.deliveries';
export const DELIVERY_V = 1;
export const GIVE_MAX = 99;
export const SENT_KEPT_MS = 30 * 24 * 60 * 60 * 1000;

export interface DeliveryDoc {
  v: 1; id: string; from: MemberId; to: MemberId; materialId: Id; n: number; state: 'open' | 'sent'; at: number;
}

export interface DeliveryDeps {
  /** Plain writes to this module's own journal. */
  put(doc: DeliveryDoc): Promise<unknown>;
  markSent(id: string): Promise<unknown>;
  drop(id: string): Promise<unknown>;
  spend(cost: Record<Id, number>, key: string): Promise<boolean>;
  grant(bundle: Bundle, key: string, o: { to: MemberId }): Promise<GrantReceipt>;
  tell(doc: DeliveryDoc): Promise<unknown>;
}

export type DeliveryResult = 'sent' | 'short';

/** Checks a document from the wire: a half-written or newer one is left alone. */
export function readDelivery(data: unknown): DeliveryDoc | null {
  const d = data as Partial<DeliveryDoc> | null;
  if (!d || typeof d !== 'object' || d.v !== DELIVERY_V) return null;
  const words = [d.id, d.from, d.to, d.materialId].every((s) => typeof s === 'string' && s.length > 0);
  const n = typeof d.n === 'number' && Number.isInteger(d.n) && d.n > 0;
  return words && n && typeof d.at === 'number' && (d.state === 'open' || d.state === 'sent') ? (d as DeliveryDoc) : null;
}

/** Steps 2 to 5. Any thrown error leaves the journal open: the spend may have landed even if the answer did not. */
export async function finishDelivery(doc: DeliveryDoc, d: DeliveryDeps): Promise<DeliveryResult> {
  const mats = { [doc.materialId]: doc.n };
  if (!(await d.spend(mats, `give.${doc.id}`))) {
    await d.drop(doc.id);
    return 'short';
  }
  await d.grant({ mats }, `give.${doc.id}`, { to: doc.to });
  await d.markSent(doc.id);
  await d.tell(doc).catch(() => undefined); // the bundle in the tray says the same
  return 'sent';
}

export async function giveMaterials(doc: DeliveryDoc, d: DeliveryDeps): Promise<DeliveryResult> {
  await d.put(doc);
  return finishDelivery(doc, d);
}

/** My journals that still need a hand, oldest first. */
export const openOf = (all: DeliveryDoc[], me: MemberId): DeliveryDoc[] =>
  all.filter((d) => d.from === me && d.state === 'open').sort((a, b) => a.at - b.at);
/** Told long since, and never opened: the materials were in the ledger all along. */
export const expired = (all: DeliveryDoc[], me: MemberId, now: number): DeliveryDoc[] =>
  all.filter((d) => d.from === me && d.state === 'sent' && now - d.at > SENT_KEPT_MS);
