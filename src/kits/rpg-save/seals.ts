// Courtesy seals: each partner writes one document per context, and neither is shown the other's before both are in.
// The partner's payload is in the local cache; this file and the battle driver are the only readers of it.
import type { BatchOp, Doc, Json } from '@/core/sdk';
import type { MemberId } from '@/kits/rpg-engine';
import { COLLECTIONS, DOC_V, DRAFT_QUIET_MS, FRAY_ID } from './constants';
import { createKeptDrafts } from './device';
import type { Ctx } from './ctx';
import { myId } from './ctx';
import { RpgError } from './errors';
import type { SealDoc, SealedPair, SealOpts } from './types';

const MAX_PAYLOAD = 2048;

export type SealView<T> = Omit<SealedPair<T>, 'draft' | 'lock' | 'unlock'>;
export type Seals = ReturnType<typeof createSeals>;

const bytes = (v: unknown): number => new TextEncoder().encode(JSON.stringify(v) ?? '').length;

/** Pure: what a member may see of a pair. `mine` and `theirs` are the stored documents, or undefined. */
export function sealView<T>(
  mine: SealDoc<T> | undefined, theirs: (Omit<SealDoc<T>, 'payload'> & { payload?: T; withheld?: boolean }) | undefined,
  o: Pick<SealOpts, 'open' | 'epoch'>, draft?: { payload: T },
): SealView<T> {
  const current = <S extends { epoch?: number; withheld?: boolean }>(s: S | undefined): S | undefined =>
    (s && (o.epoch === undefined || s.withheld || s.epoch === o.epoch) ? s : undefined);
  const m = current(mine);
  const t = current(theirs);
  const myLock = Boolean(m?.locked && m.by !== FRAY_ID);
  const theirsLocked = Boolean(t?.locked);
  const theirsByFray = theirsLocked && t?.by === FRAY_ID;
  const bothLocked = myLock && theirsLocked;
  // a payload under Fray's lock is only a draft the partner left: it is never shown as their answer
  const visible = t && !theirsByFray && !t.withheld && t.payload !== undefined && (bothLocked || o.open) ? t.payload : undefined;
  const own = !myLock && draft ? draft.payload : m?.payload;
  return {
    status: bothLocked ? 'both' : myLock ? 'mine-sealed' : theirsLocked ? 'theirs-sealed' : 'draft',
    ...(own !== undefined ? { mine: { payload: own, locked: myLock } } : {}),
    theirsLocked, theirsByFray, ...(visible !== undefined ? { theirs: visible } : {}), bothLocked, canUnlock: myLock && !theirsLocked,
  };
}

export function createSeals(x: Ctx) {
  const { env, store, read } = x;
  /** Drafts still inside their 600 ms of quiet. */
  const waiting = new Map<string, { ctx: string; o: SealOpts; payload: unknown; save: () => Promise<void>; cancel: () => void }>();
  const kept = createKeptDrafts(env);
  const listeners = new Set<() => void>();
  let version = 0;
  const changed = (): void => { version += 1; for (const cb of [...listeners]) cb(); };

  const docId = (ctx: string, memberId: MemberId): string => `${ctx}.${memberId}`;
  /** The other end: the partner once they have a Tender (always for a strict seal), else Fray's place. */
  const otherEnd = (strict?: boolean): MemberId => {
    const partner = read.partner();
    return partner && (strict || read.partnerHasHero()) ? partner : FRAY_ID;
  };
  const stored = <T>(ctx: string, memberId: MemberId): SealDoc<T> | undefined => store.get<SealDoc<T>>('seals', docId(ctx, memberId));

  function theirSeal<T>(ctx: string, other: MemberId): Parameters<typeof sealView<T>>[1] {
    const doc: Doc<unknown> | undefined = store.raw('seals', docId(ctx, other));
    if (doc?.locked) return { v: 1, ctx, memberId: other, locked: true, by: other, touchedAt: 0, withheld: true };
    return stored<T>(ctx, other);
  }

  function view<T>(ctx: string, o: SealOpts = {}, other: MemberId = otherEnd(o.strict)): SealView<T> {
    const me = read.me();
    if (!me) return sealView<T>(undefined, undefined, o);
    const pending = waiting.get(docId(ctx, me)) as { payload: T } | undefined;
    const strictDraft = o.strict ? store.get<SealDoc<T>>('seals', `${docId(ctx, me)}.draft`)?.payload : undefined;
    const draft = pending ?? (strictDraft !== undefined ? { payload: strictDraft } : undefined);
    return sealView<T>(stored<T>(ctx, me), theirSeal<T>(ctx, other), { epoch: o.epoch, open: o.strict ? false : o.open }, draft);
  }

  function checked(payload: unknown): void {
    if (payload === undefined || bytes(payload) > MAX_PAYLOAD) throw new RpgError('invalid', 'a sealed answer holds at most 2 KB');
  }
  const body = <T>(ctx: string, me: MemberId, o: SealOpts, payload: T, locked: boolean): SealDoc<T> => ({
    v: DOC_V.seals, ctx, memberId: me, ...(o.epoch !== undefined ? { epoch: o.epoch } : {}), payload, locked,
    ...(locked ? { lockedAt: env.now() } : {}), by: me, ...(o.runId ? { runId: o.runId } : {}), touchedAt: env.now(),
  });
  /** My lock as one operation, for a transaction that resolves in the same batch. */
  const lockOp = <T>(ctx: string, o: SealOpts, payload: T): BatchOp => {
    checked(payload);
    const me = myId(x);
    return store.set('seals', docId(ctx, me), body(ctx, me, o, payload, true));
  };

  function draft<T>(ctx: string, o: SealOpts, payload: T): void {
    checked(payload);
    const me = myId(x);
    const id = docId(ctx, me);
    waiting.get(id)?.cancel();
    const save = async (): Promise<void> => {
      if (waiting.get(id)?.save !== save) return;
      waiting.get(id)!.cancel();
      waiting.delete(id);
      const doc = body(ctx, me, o, payload, false);
      const op: BatchOp = o.strict
        ? { op: 'set', coll: COLLECTIONS.seals, id: `${id}.draft`, data: doc as unknown as Json, opts: { private: true } }
        // replaces the document: a merge would keep parts of an older answer inside the new one
        : store.set('seals', id, doc);
      const now = view<T>(ctx, o);
      if (!now.mine?.locked) await store.plain([op]);
      changed();
    };
    waiting.set(id, { ctx, o, payload, save, cancel: env.after(DRAFT_QUIET_MS, () => { save().catch(() => undefined); }) });
    changed();
  }
  /** Saves waiting drafts now: when a screen closes, or the page is about to go. */
  async function flushDrafts(ctx?: string): Promise<void> {
    const jobs = [...waiting.entries()].filter(([id]) => ctx === undefined || id.startsWith(`${ctx}.`));
    await Promise.all(jobs.map(([, w]) => w.save().catch(() => undefined)));
  }

  /** The page is about to go: whatever is still being written stays on this phone until the next start. */
  function keepDrafts(): void {
    const me = read.me();
    if (me) kept.put([...waiting.values()].map(({ ctx, o, payload }) => ({ ctx, memberId: me, o, payload, at: env.now() })));
    void flushDrafts();
  }
  /** Picks up what the last page left behind, unless something newer or sealed is there. */
  async function restoreDrafts(): Promise<void> {
    await store.loadAll();
    const me = read.me();
    if (!me) return;
    for (const { ctx, o, payload, at } of kept.take(me)) {
      const id = docId(ctx, me);
      const known = stored(ctx, me);
      const saved = o.strict ? store.get<SealDoc>('seals', `${id}.draft`) : known;
      if (known?.locked || waiting.has(id) || (saved?.touchedAt ?? 0) > at) continue;
      if (JSON.stringify(saved?.payload) !== JSON.stringify(payload)) draft(ctx, o, payload);
    }
  }

  function dropDraft(id: string): void {
    waiting.get(id)?.cancel();
    waiting.delete(id);
  }

  /** `rewrite`: a pick for a fork may change until something resolves it, so two locks do not close it. */
  async function lock<T>(ctx: string, o: SealOpts & { rewrite?: boolean }, payload: T, other: MemberId = otherEnd(o.strict)): Promise<void> {
    checked(payload);
    store.assertWritable();
    const me = myId(x);
    const id = docId(ctx, me);
    const now = view<T>(ctx, o, other);
    if (now.bothLocked && !o.rewrite) {
      if (JSON.stringify(now.mine?.payload) === JSON.stringify(payload)) return;
      throw new RpgError('stale', 'both are sealed');
    }
    dropDraft(id);
    if (o.strict) {
      const ops: BatchOp[] = [{
        op: 'set', coll: COLLECTIONS.seals, id, data: body(ctx, me, o, payload, true) as unknown as Json, opts: { sealed: ctx },
      }];
      if (store.raw('seals', `${id}.draft`)) ops.push(store.del('seals', `${id}.draft`));
      await store.plain(ops);
    } else {
      await store.plain([lockOp(ctx, o, payload)]);
    }
    changed();
  }

  /** My lock, answered by the server: what comes after it can count on the lock being there. Offline it is refused, not queued. */
  async function lockNow<T>(ctx: string, o: SealOpts, payload: T): Promise<void> {
    checked(payload);
    const me = myId(x);
    const id = docId(ctx, me);
    await store.tx<void>({
      derive: () => {
        const was = store.read<SealDoc<T>>('seals', id);
        if (was?.data.locked && JSON.stringify(was.data.payload) === JSON.stringify(payload)) return { ops: [], result: undefined };
        return { ops: [store.cas('seals', id, body(ctx, me, o, payload, true), was)], result: undefined };
      },
    });
    changed();
  }

  async function unlock(ctx: string, o: SealOpts, other: MemberId = otherEnd(o.strict)): Promise<void> {
    store.assertWritable();
    const me = myId(x);
    const id = docId(ctx, me);
    const now = view<unknown>(ctx, o, other);
    if (now.bothLocked) throw new RpgError('stale', 'both are sealed');
    if (!now.mine?.locked) return;
    if (o.strict) {
      const draftDoc = body(ctx, me, o, now.mine.payload, false);
      await store.plain([
        { op: 'del', coll: COLLECTIONS.seals, id },
        { op: 'set', coll: COLLECTIONS.seals, id: `${id}.draft`, data: draftDoc as unknown as Json, opts: { private: true } },
      ]);
    } else {
      await store.plain([store.merge('seals', id, { locked: false, touchedAt: env.now() })]);
    }
    changed();
  }

  /** Fray takes the other end for this epoch. A real lock that is already there stands. */
  async function frayLock(ctx: string, o: SealOpts, other: MemberId): Promise<void> {
    await store.tx<void>({
      derive: () => {
        const was = store.read<SealDoc>('seals', docId(ctx, other));
        const same = was && (o.epoch === undefined || was.data.epoch === o.epoch);
        if (same && was.data.locked) return { ops: [], result: undefined };
        const at = env.now();
        const next: SealDoc = {
          ...(was?.data ?? { v: DOC_V.seals, ctx, memberId: other }), ...(o.epoch !== undefined ? { epoch: o.epoch } : {}),
          locked: true, lockedAt: at, by: FRAY_ID, ...(o.runId ? { runId: o.runId } : {}), touchedAt: at,
        } as SealDoc;
        return { ops: [store.cas('seals', docId(ctx, other), next, was)], result: undefined };
      },
    });
  }

  /** Clears the working seals of a finished run or expedition. Best effort. */
  async function sweepRun(runId: string): Promise<void> {
    const ids = store.list<SealDoc>('seals').filter((s) => s.data.runId === runId).map((s) => s.id);
    for (let i = 0; i < ids.length; i += 90) await store.plain(ids.slice(i, i + 90).map((id) => store.del('seals', id)));
  }

  return {
    view, draft, flushDrafts, keepDrafts, restoreDrafts, lock, lockNow, lockOp, unlock, frayLock, sweepRun, stored, otherEnd,
    version: () => version,
    subscribe(cb: () => void): () => void { listeners.add(cb); return () => { listeners.delete(cb); }; },
  };
}
