// Everything Driftwood writes (spec 4.4 to 4.9). Plain optimistic writes that work offline; the only compare-and-set is
// inside the seal kit.
import { link } from '@/core/nav';
import { OfflineError, blobs, db, newId, now, type Json, type Member } from '@/core/sdk';
import { day as days, notify } from '@/core/services';
import {
  hasMoment, isKept, keep, moment, refKey, refLink, setMySide, unkeep, type BlobId, type Keepsake, type KeepsakeKind, type LocalDay, type UsRef,
} from '@/kits/us-common-kit';
import { SealError, type SealedPair } from '@/kits/us-seal-kit';
import { hash14, kidOf } from './ids';
import { cleanSide, laughTitle, type ComposeMode, type Pair } from './logic';
import {
  COLL, CREDIT_MAX, ID, LAUGH_MAX, laughRef, memoryRef, type KeepsakeMeta, type Laugh, type LaughType, type MemoryInput, type PhotoInfo,
  type SideBody, type VaultEntry,
} from './model';
import { localEntry, slotOfEntry, type Landing, type Outbox, type OutboxTarget, type StagedPhoto } from './outbox';

export interface Ctx { me: Member; partner: Member | null; today: LocalDay }
type Keepable = Pick<Keepsake, 'id' | 'source'>;

const json = (value: object): Json => value as unknown as Json;

/** For writes nobody waits for. The platform rolls a refused write back and says so; this is for the developer. */
export function report(what: string): (e: unknown) => void {
  return (e) => console.error(`[us-memories] ${what} failed`, e);
}

// ------------------------------------------------------------------------------------------- notifications (4.9)

export const noticeKeys = {
  fresh: (by: string): string => `${ID}:new:${by}`,
  side: (kid: string, by: string): string => `${ID}:side:${kid}:${by}`,
  both: (kid: string): string => `${ID}:sides:${kid}`,
  ahead: (kid: string, by: string): string => `${ID}:ahead:${kid}:${by}`,
  laugh: (by: string): string => `${ID}:laugh:${by}`,
};

/** Never quotes a title, a side or a joke. */
function tell(ctx: Ctx, n: { title: string; body?: string; key: string; link: string; kind?: 'gift' | 'info' }): void {
  if (!ctx.partner) return;
  notify.partner({ feature: ID, kind: 'gift', ...n }).catch(report('telling the partner'));
}
const untell = (...keys: string[]): void => {
  for (const key of keys) notify.clear(key).catch(report('clearing a notice'));
};

/** The in-app address of a keepsake's screen. */
export function screenPath(k: Keepable): string {
  return k.source.module === ID && (k.source.kind === 'memory' || k.source.kind === 'laugh')
    ? `/${k.source.kind}/${encodeURIComponent(k.source.id)}`
    : `/keepsake/${encodeURIComponent(k.id)}`;
}
const screenLink = (k: Keepable): string => link(ID, screenPath(k));

// ------------------------------------------------------------------------------------------------ memories (4.4)

export interface NewMemory {
  id: string;
  input: MemoryInput;
  /** blob ids that already exist, and 'local:<slot>' for staged ones */
  order: string[];
  staged: StagedPhoto[];
  from?: UsRef | null;
}

/** Resolves false when nothing was kept. The side is written by the caller, who holds its sealed pair. */
export async function createMemory(ctx: Ctx, outbox: Outbox, m: NewMemory): Promise<false | Keepable> {
  const { title, caption, day, kind, by } = m.input;
  const source = memoryRef(m.id, title, kind);
  const kid = kidOf(source);
  const meta: KeepsakeMeta = { v: 1, author: ctx.me.id, from: m.from ?? null };
  const photos = m.order.filter((entry) => slotOfEntry(entry) === null);
  const kept = await keep({ kind, day, title, body: caption, photos, by, source });
  if (!kept.ok) return false;
  await db.set(COLL.meta, kid, json(meta));
  if (m.staged.length > 0) await outbox.put({ type: 'memory', kid, source }, m.order, m.staged);
  moment('memory.added', { about: source });
  tell(ctx, { title: `${ctx.me.name} kept a memory`, body: "It's in Driftwood, with room for your side.", key: noticeKeys.fresh(ctx.me.id), link: refLink(source) });
  return { id: kid, source };
}

export interface MemoryEdit { input: MemoryInput; order: string[]; staged: StagedPhoto[] }

/** Author only. Fires no moment and tells nobody. */
export async function saveEdit(outbox: Outbox, k: Keepsake, meta: KeepsakeMeta | undefined, e: MemoryEdit): Promise<boolean> {
  const { title, caption, day, kind, by } = e.input;
  const source = memoryRef(k.source.id, title, kind);
  const photos = await outbox.put({ type: 'memory', kid: k.id, source }, e.order, e.staged);
  const kept = await keep({ kind, day, title, body: caption, photos, by, source });
  if (!kept.ok) return false;
  const dropped = Object.keys(meta?.photos ?? {}).filter((id) => meta?.photos?.[id] && (k.photos ?? []).includes(id) && !photos.includes(id));
  if (dropped.length > 0) {
    await db.merge(COLL.meta, k.id, { photos: Object.fromEntries(dropped.map((id) => [id, null])) });
    void removeBlobs(dropped.flatMap((id) => [id, meta?.photos?.[id]?.t]));
  }
  return true;
}

/** An orphaned blob is acceptable: being offline must not stop a delete. */
async function removeBlobs(ids: readonly (BlobId | undefined)[]): Promise<void> {
  await Promise.all(ids.map((id) => (id ? blobs.remove(id).catch((e: unknown) => {
    if (!(e instanceof OfflineError)) console.warn('[us-memories] could not remove a photo:', e);
  }) : undefined)));
}

/** The outbox has sent a keepsake's photos: put them where both phones can see them. */
export async function landPhotos(target: OutboxTarget, photos: BlobId[], info: Record<BlobId, PhotoInfo>, find: (kid: string) => Keepsake | undefined): Promise<Landing> {
  const { kid, source, type } = target;
  await Promise.all([db.load(COLL.meta), db.load(COLL.vault)]);
  const k = find(kid);
  if (!k) return !db.isLoading(COLL.meta) && !db.get(COLL.meta, kid) && !isKept(source) ? 'gone' : 'wait';
  if (type === 'laugh') {
    if (!db.get(COLL.vault, source.id)) return db.isLoading(COLL.vault) ? 'wait' : 'gone';
    const id = photos.at(-1);
    const sizes = id ? info[id] : undefined;
    if (id && sizes) await db.merge(COLL.vault, source.id, { photo: { id, thumb: sizes.t, w: sizes.w, h: sizes.h } });
  }
  const kept = await keep({ ...currentOf(k), photos });
  if (!kept.ok) return 'wait';
  await db.merge(COLL.meta, kid, json({ photos: info }));
  return 'landed';
}

/** What keep() needs to patch an existing keepsake without changing it. A kept answer was depth 1 or 2 by rule. */
function currentOf(k: Keepsake): { kind: KeepsakeKind; day: LocalDay; title: string; by: Keepsake['by']; source: UsRef; depth?: 1 } {
  return { kind: k.kind, day: k.day, title: k.title, by: k.by, source: k.source, ...(k.kind === 'answer' ? { depth: 1 as const } : {}) };
}

/** Out of the timeline, for both. Records nobody and tells nobody. */
export async function setTucked(k: Keepsake, hidden: boolean): Promise<void> {
  await keep({ ...currentOf(k), hidden });
}

export async function deleteKeepsake(outbox: Outbox, k: Keepsake, meta: KeepsakeMeta | undefined, pair: SealedPair<SideBody>): Promise<void> {
  await outbox.drop(k.id);
  if (pair.state.mine && !pair.state.mine.removed) {
    // Offline, or opened this very second: the pair stays behind, unreferenced.
    await (pair.state.mine.locked ? pair.removeMine() : pair.unsend()).catch((e: unknown) => {
      if (!(e instanceof SealError)) report('taking my side along')(e);
    });
  }
  await unkeep(k.source);
  void removeBlobs(Object.entries(meta?.photos ?? {}).flatMap(([id, p]) => (p ? [id, p.t] : [])));
  await db.del(COLL.meta, k.id);
  if (k.source.kind === 'laugh') await db.del(COLL.vault, k.source.id);
}

// --------------------------------------------------------------------------------------------------- sides (4.6)

/** Write my line the way `composeMode` says. Rejects with a SealError when an edit cannot go through. */
export async function writeSide(ctx: Ctx, k: Keepable, pair: SealedPair<SideBody>, mode: ComposeMode, raw: string, hadOne = false): Promise<void> {
  const text = cleanSide(raw);
  if (!text) return;
  if (mode === 'edit') {
    await pair.editBeforeReveal({ text });
    return;
  }
  const to = { link: screenLink(k) };
  if (mode === 'plain') {
    await setMySide(k.source, text);
    pair.clearDraft();
    if (!hadOne) tell(ctx, { ...to, title: `${ctx.me.name} added their side to a memory`, key: noticeKeys.side(k.id, ctx.me.id) });
    return;
  }
  const theirsIsIn = pair.state.theirs?.exists === true && !pair.state.theirs.removed;
  await pair.seal({ text });
  tell(ctx, theirsIsIn
    ? { ...to, title: 'Both sides are in', body: 'Two clamshells ready to open.', key: noticeKeys.both(k.id) }
    : { ...to, title: `${ctx.me.name} tucked their side into a memory`, body: 'Add yours whenever. They open together.', key: noticeKeys.side(k.id, ctx.me.id) });
}

/** Still sealed: as if it had never been written. Already open: gone from both phones. */
export async function takeSideBack(ctx: Ctx, k: Keepable, pair: SealedPair<SideBody>): Promise<void> {
  const mine = pair.state.mine;
  if (mine && !mine.removed) await (mine.locked ? pair.removeMine() : pair.unsend());
  await setMySide(k.source, null);
  untell(noticeKeys.side(k.id, ctx.me.id), noticeKeys.ahead(k.id, ctx.me.id));
}

export async function sendSideAhead(ctx: Ctx, k: Keepable, pair: SealedPair<SideBody>): Promise<void> {
  await pair.sendMineNow();
  untell(noticeKeys.side(k.id, ctx.me.id));
  tell(ctx, { title: `${ctx.me.name} sent their side ahead`, body: 'Read it any time.', key: noticeKeys.ahead(k.id, ctx.me.id), link: screenLink(k) });
}

/** Both lines are open here. Keyed, so it pays the two of you once whoever gets there first. */
export function payForBothSides(k: Keepable, P: Pair, wrotePlainly: boolean): boolean {
  const key = refKey(k.source);
  if (!(P.mine || P.theirs || wrotePlainly) || hasMoment('memory.both-sides', key)) return false;
  moment('memory.both-sides', { key, about: k.source });
  return true;
}

// ---------------------------------------------------------------------------------------------------- vault (4.7)

export interface LaughInput { type: LaughType; text: string; credit?: string; photo?: StagedPhoto | null }

const cleanLaugh = (l: Pick<LaughInput, 'type' | 'text' | 'credit'>): Pick<VaultEntry, 'type' | 'text' | 'credit'> => ({
  type: l.type,
  text: l.text.trim().replace(/\n{3,}/g, '\n\n').slice(0, LAUGH_MAX).trim(),
  credit: l.type === 'quote' ? l.credit?.replace(/\s+/g, ' ').trim().slice(0, CREDIT_MAX).trim() || null : null,
});

/** Resolves with the new entry's id, or null when there was nothing to bank. */
export async function bankLaugh(ctx: Ctx, outbox: Outbox, l: LaughInput): Promise<string | null> {
  const words = cleanLaugh(l);
  if (!words.text && !l.photo) return null;
  const id = newId();
  const entry: VaultEntry = { v: 1, ...words, day: ctx.today, by: ctx.me.id, at: now() };
  const title = laughTitle(entry);
  const source = laughRef(id, title);
  const kid = kidOf(source);
  await db.set(COLL.vault, id, json(entry));
  await keep({ kind: 'laugh', day: entry.day, title, by: 'both', source });
  await db.set(COLL.meta, kid, json({ v: 1, author: ctx.me.id } satisfies KeepsakeMeta));
  if (l.photo) await outbox.put({ type: 'laugh', kid, source }, [localEntry(l.photo.slot)], [l.photo]);
  moment('laugh.banked', { about: source });
  tell(ctx, { kind: 'info', title: `${ctx.me.name} banked a laugh`, key: noticeKeys.laugh(ctx.me.id), link: link(ID, '/vault') });
  return id;
}

/** Author only. Resolves false when the words are empty and there is no photo to carry it. */
export async function editLaugh(entry: Laugh, hasPhoto: boolean, change: Pick<LaughInput, 'type' | 'text' | 'credit'> & { day: LocalDay }): Promise<boolean> {
  const words = cleanLaugh(change);
  if (!words.text && !hasPhoto) return false;
  const title = laughTitle(words);
  await db.merge(COLL.vault, entry.id, json({ ...words, day: change.day }));
  return (await keep({ kind: 'laugh', day: change.day, title, by: 'both', source: laughRef(entry.id, title) })).ok;
}

export async function setMuted(id: string, muted: boolean): Promise<void> {
  await db.merge(COLL.vault, id, { muted: muted ? true : null });
}

const marked = new Set<string>();
/** Today's laugh is on a screen. At most once per entry, day and phone; two phones write the same day. */
export function markResurfaced(entry: Pick<Laugh, 'id' | 'lastShown'>, today: LocalDay): void {
  const key = `${entry.id}/${today}`;
  if (entry.lastShown === today || marked.has(key)) return;
  marked.add(key);
  Promise.all([db.merge(COLL.vault, entry.id, { lastShown: today }), db.inc(COLL.vault, entry.id, 'shown', 1)]).catch(report('marking a laugh'));
}

export const setNudge = (kid: string, prompt: string): Promise<void> => db.merge(COLL.meta, kid, { v: 1, ask: prompt }).then(() => undefined);

/** No connection, whichever way it shows: the SDK's own error, or the TypeError browsers throw from fetch(). */
export const isOffline = (e: unknown): boolean =>
  e instanceof OfflineError || (e instanceof TypeError && /fetch|network|load failed/i.test(e.message));

export const dayOf = (at: number): LocalDay => days.key(at);
export const newSlot = (): string => hash14(newId());
