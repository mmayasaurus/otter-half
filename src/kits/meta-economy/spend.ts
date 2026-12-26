// Spending (spec 4.10 and 4.11). The purse itself, and with it overdraft and double-spend protection, belongs to
// the platform's rewards service. This file keeps the couple's receipt for each purchase: who may see it, how long it
// can be taken back, and what still has to be put right after a dropped connection.
import { LANTERN, SPEND } from './config';
import { emit } from './bus';
import { check } from './guard';
import { cleanLine } from './lanterns';
import { resolvePouchNotice, sendPouchNotice, stats } from './ports';
import { STRINGS, t } from './strings';
import { fill } from '@/core/copy';
import {
  COLL, MODULE_ID, casMerge, deviceId, get, getDoc, isOnline, isReady, list, me, newId, now, op, partner, payOnce, ready,
  takeFromPurse, write,
} from './store';
import type { GiftResult, LedgerEntry, LedgerKind, PouchAmount, SpendRequest, SpendResult } from './types';

const POUCH_REF = 'meta-economy:pouch';
const LANTERN_REF = 'meta-economy:lantern';

const insufficient: SpendResult = { ok: false, reason: 'insufficient' };
const offline: SpendResult = { ok: false, reason: 'offline' };

/** Item gifts stay with the buyer, so the surprise holds. Everything else is the couple's to see. */
export const isPrivate = (entry: Pick<LedgerEntry, 'kind'>): boolean => entry.kind === 'gift';

/** The words in the wallet service's own ledger, which both partners can read. */
export function publicReason(entry: Pick<LedgerEntry, 'kind' | 'label'>): string {
  if (entry.kind === 'gift') return t('reason.gift');
  if (entry.kind === 'pouch') return t('reason.pouch');
  if (entry.kind === 'lantern') return t('reason.lantern');
  return entry.label ?? t('reason.spend');
}

const clipNote = (note: string | undefined): string | undefined => {
  const flat = (note ?? '').replace(/\s+/g, ' ').trim();
  return Array.from(flat).slice(0, SPEND.noteMax).join('') || undefined;
};

type Purchase = Omit<LedgerEntry, 'id' | 'at' | 'by' | 'device' | 'state' | 'undoUntil'>;

/** Purchases this phone is asking the purse about right now. */
const buying = new Set<string>();

/**
 * The same purchase from this phone, still without an answer. Buying it again means "try again": it goes on under the
 * same receipt and the same key, so the price leaves the purse once even if the first try did arrive.
 */
function unansweredTwin(what: Purchase): LedgerEntry | undefined {
  const mine = me().id;
  const device = deviceId();
  return list(COLL.ledger)
    .map((doc) => doc.data)
    .find((e) =>
      e?.state === 'pending' && e.by === mine && e.device === device && !buying.has(e.id) && e.kind === what.kind && e.itemRef === what.itemRef &&
      e.moduleId === what.moduleId && e.currency === what.currency && e.amount === what.amount && e.giftTo === what.giftTo);
}

async function openReceipt(what: Purchase): Promise<LedgerEntry> {
  const at = now();
  const twin = unansweredTwin(what);
  if (twin) {
    const again = { undoUntil: at + SPEND.undoMs, triedAt: at };
    buying.add(twin.id);
    await write([op.merge(COLL.ledger, twin.id, { ...again, note: what.note ?? null, label: what.label ?? null })]);
    return { ...what, id: twin.id, at: twin.at, by: twin.by, device: twin.device, state: 'pending', ...again };
  }
  const entry: LedgerEntry = { ...what, id: newId(), at, by: me().id, device: deviceId(), state: 'pending', undoUntil: at + SPEND.undoMs };
  buying.add(entry.id);
  await write([op.set(COLL.ledger, entry.id, entry, isPrivate(entry) ? { private: true } : undefined)]);
  return entry;
}

async function buy(what: Purchase): Promise<{ result: SpendResult; entry?: LedgerEntry }> {
  if (!isReady()) await ready();
  if (!isOnline()) return { result: offline };
  const entry = await openReceipt(what);
  try {
    const price = { moduleId: entry.moduleId, reason: publicReason(entry), currency: entry.currency, amount: entry.amount };
    const outcome = await takeFromPurse(price, `spend:${entry.id}`);
    if (outcome === 'short' || outcome === 'busy') {
      await write([op.merge(COLL.ledger, entry.id, { state: 'void' })]);
      return { result: outcome === 'short' ? insufficient : offline };
    }
    // No answer is not "no": the entry stays pending. Trying again picks it up, or the host settles it from the
    // wallet's own ledger.
    if (outcome === 'offline') return { result: offline };
    const done: LedgerEntry = { ...entry, state: 'done' };
    await write([op.merge(COLL.ledger, entry.id, { state: 'done' })]);
    if (done.currency === 'pearls') stats().bump('meta-economy.pearls-spent', done.amount);
    emit('spend', { entry: done });
    return { result: { ok: true, ledgerId: done.id, undoUntil: done.undoUntil }, entry: done };
  } finally {
    buying.delete(entry.id);
  }
}
/** Is a buy() on this phone still busy with this receipt? Then nobody else judges it. */
export const isBuying = (id: string): boolean => buying.has(id);

function validAmount(currency: 'shells' | 'pearls', amount: number): boolean {
  return Number.isInteger(amount) && amount > 0 && amount <= (currency === 'pearls' ? SPEND.maxPearls : SPEND.maxShells);
}

export async function spend(req: SpendRequest): Promise<SpendResult> {
  const currency = req?.currency;
  if (!check(currency === 'shells' || currency === 'pearls', `unknown currency "${String(currency)}"`)) return insufficient;
  if (!check(validAmount(currency, req.amount), `${String(req.amount)} ${currency} is not a price`)) return insufficient;
  if (!check(Boolean(req.itemRef) && Boolean(req.moduleId), 'spend needs an itemRef and a moduleId')) return insufficient;
  if (!check(req.giftTo === undefined || currency === 'shells', 'Pearls already belong to both; they cannot be a gift')) return insufficient;
  if (!check(req.giftTo === undefined || req.giftTo !== me().id, 'a gift is for the partner')) return insufficient;
  const note = clipNote(req.note);
  const kind: LedgerKind = req.giftTo ? 'gift' : 'spend';
  const { result } = await buy({
    kind, currency, amount: req.amount, itemRef: req.itemRef, moduleId: req.moduleId,
    ...(req.label ? { label: req.label.trim().slice(0, 60) } : {}),
    ...(req.giftTo ? { giftTo: req.giftTo } : {}),
    ...(note ? { note } : {}),
  });
  return result;
}

/** Whether the person on this phone can still take a purchase back. */
export function canUndo(entry: LedgerEntry, memberId: string, at: number): boolean {
  return (
    entry.by === memberId && entry.state === 'done' && !entry.undoneAt && !entry.sealed && entry.pouch !== 'opened' && at <= entry.undoUntil
  );
}

/**
 * Put a purchase's price back. The service pays each key once, so any phone may repeat it. A pouch uses one key for
 * undo and opening: its Shells return exactly once whichever happens.
 */
export async function giveBack(entry: LedgerEntry, how: 'refunded' | 'applied'): Promise<void> {
  const paid = await payOnce(
    {
      moduleId: entry.moduleId,
      reason: how === 'applied' ? t('reason.pouch') : entry.kind === 'gift' ? t('reason.gift.back') : t('reason.back'),
      shells: entry.currency === 'shells' ? entry.amount : 0,
      pearls: entry.currency === 'pearls' ? entry.amount : 0,
      bondXp: 0,
    },
    entry.kind === 'pouch' ? `pouch:${entry.id}` : `refund:${entry.id}`,
  );
  if (!paid.queued) await write([op.merge(COLL.ledger, entry.id, { [how]: true })]);
}

/** A receipt with the other partner's seal on it, if there is one. */
export const withSeal = (entry: LedgerEntry): LedgerEntry => (get(COLL.seals, entry.id) ? { ...entry, sealed: true } : entry);

const undoTold = new Set<string>();
/** Everything that follows once the server has marked a purchase as undone. Safe to repeat: the repair job does. */
export async function finishUndo(entry: LedgerEntry): Promise<void> {
  if (entry.kind === 'lantern') await write([op.merge(COLL.lanterns, entry.id, { undone: true })]);
  await giveBack(entry, 'refunded');
  if (entry.kind === 'pouch') await resolvePouchNotice(entry.id).catch(() => undefined);
  if (undoTold.has(entry.id)) return;
  undoTold.add(entry.id);
  emit('undo', { entry: { ...entry, refunded: true } });
}

/** Take a purchase back: 'already' when that was done before, 'late' when it is settled for good, 'offline' when no answer came. */
export async function takeBack(ledgerId: string): Promise<'ok' | 'already' | 'late' | 'offline'> {
  if (!isReady()) await ready();
  if (!isOnline()) return 'offline';
  const mine = me().id;
  const at = now();
  const result = await casMerge(
    COLL.ledger, ledgerId,
    (entry) => (canUndo(withSeal(entry), mine, now()) ? { undoneAt: at } : null),
    (entry) => entry.undoneAt === at,
  );
  if (result === 'offline') return 'offline';
  if (result === 'refused') return get(COLL.ledger, ledgerId)?.undoneAt ? 'already' : 'late';
  await finishUndo({ ...get(COLL.ledger, ledgerId)!, undoneAt: at });
  return 'ok';
}
export const undoSpend = async (ledgerId: string): Promise<boolean> => (await takeBack(ledgerId)) === 'ok';

export async function sealSpend(ledgerId: string): Promise<void> {
  if (!check(typeof ledgerId === 'string' && ledgerId !== '', 'sealSpend needs a ledgerId')) return;
  if (!isReady()) await ready();
  if (get(COLL.ledger, ledgerId)?.by === me().id) await write([op.merge(COLL.ledger, ledgerId, { sealed: true })]);
  else await write([op.set(COLL.seals, ledgerId, { at: now(), by: me().id })]);
}

// ----- pouches -----------------------------------------------------------------------------------------------------

export async function giftShells(req: { amount: PouchAmount; note?: string }): Promise<SpendResult> {
  const other = partner();
  if (!check((SPEND.pouchAmounts as readonly number[]).includes(req?.amount), `a pouch holds ${SPEND.pouchAmounts.join(', ')} Shells`)) return insufficient;
  if (!check(Boolean(other), 'a pouch needs a partner')) return insufficient;
  const note = clipNote(req.note);
  const { result, entry } = await buy({
    kind: 'pouch', currency: 'shells', amount: req.amount, itemRef: POUCH_REF, moduleId: MODULE_ID, giftTo: other!.id, pouch: 'sent',
    ...(note ? { note } : {}),
  });
  if (!entry) return result;
  emit('gift', { entry, phase: 'sent' });
  await announcePouch(entry).catch(() => undefined);
  return result;
}

export function announcePouch(entry: LedgerEntry): Promise<void> {
  return sendPouchNotice({
    title: fill(STRINGS['notice.partner.gift.title'], { sender: me().name }),
    body: STRINGS['notice.partner.gift.body'],
    ledgerId: entry.id,
  });
}

const contents = (entry: LedgerEntry): Pick<GiftResult, 'amount' | 'note'> => ({ amount: entry.amount, ...(entry.note ? { note: entry.note } : {}) });

export async function openGift(ledgerId: string): Promise<GiftResult> {
  const noAnswer: GiftResult = { ok: false, amount: 0, reason: 'offline' };
  if (!isReady()) await ready();
  if (!isOnline()) return noAnswer;
  const mine = me().id;
  const result = await casMerge(
    COLL.ledger, ledgerId,
    (entry): Partial<LedgerEntry> | null =>
      entry.kind === 'pouch' && entry.giftTo === mine && entry.state === 'done' && entry.pouch === 'sent' && !entry.undoneAt ? { pouch: 'opened' } : null,
    (entry) => entry.pouch === 'opened',
  );
  if (result === 'offline') return noAnswer;
  if (result !== 'ok') {
    const found = get(COLL.ledger, ledgerId);
    if (found?.kind === 'pouch' && found.giftTo === mine && found.pouch === 'opened') return { ok: false, ...contents(found), reason: 'already-open' };
    return { ok: false, amount: 0, reason: 'taken-back' };
  }
  const entry: LedgerEntry = { ...get(COLL.ledger, ledgerId)!, pouch: 'opened' };
  await giveBack(entry, 'applied');
  stats().bump('meta-economy.pouches');
  await resolvePouchNotice(ledgerId).catch(() => undefined);
  emit('gift', { entry: { ...entry, applied: true }, phase: 'opened' });
  return { ok: true, ...contents(entry) };
}

// ----- lanterns ----------------------------------------------------------------------------------------------------

/** The lantern a paid entry stands for. Same id as its receipt, so writing it twice is harmless. */
export function placeLantern(entry: LedgerEntry): Promise<void> {
  return write([
    op.set(COLL.lanterns, entry.id, { id: entry.id, at: entry.at, by: entry.by, ledgerId: entry.id, ...(entry.note ? { line: entry.note } : {}) }),
  ]);
}

export async function lightLantern(req: { line?: string }): Promise<SpendResult & { lanternId?: string }> {
  const line = cleanLine(req?.line);
  const { result, entry } = await buy({
    kind: 'lantern', currency: 'shells', amount: LANTERN.price, itemRef: LANTERN_REF, moduleId: MODULE_ID, ...(line ? { note: line } : {}),
  });
  if (!entry) return result;
  await placeLantern(entry);
  stats().bump('meta-economy.lanterns');
  return { ...result, lanternId: entry.id };
}

export async function editLantern(lanternId: string, line: string): Promise<boolean> {
  if (!isReady()) await ready();
  const doc = getDoc(COLL.lanterns, lanternId);
  if (!doc?.data || doc.data.by !== me().id || doc.data.undone) return false;
  await write([op.merge(COLL.lanterns, lanternId, { line: cleanLine(line) ?? null })]);
  return true;
}

