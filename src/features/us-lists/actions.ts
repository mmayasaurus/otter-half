// Everything the module writes. Screens call these; the rules live in logic/, the documents in the SDK. Plain
// writes apply at once and queue offline, so nothing here makes a screen wait except sharing and claiming.
import { OfflineError, connection, db, newId, now } from '@/core/sdk';
import type { BatchOp, Json, Member } from '@/core/sdk';
import { link } from '@/core/nav';
import { getPref, setPref } from '@/core/prefs';
import { deviceZone, notify, settings } from '@/core/services';
import { moment } from '@/kits/us-common-kit';
import type { UsRef, Who } from '@/kits/us-common-kit';
import { keyAt, keyBetween, nameId, normalizeName, patchKeepingPrev, restore, softDelete } from '@/kits/us-plan-kit';
import type { QuickAddResult } from '@/kits/us-plan-kit';
import { COLL, FEATURE, FLARES_PER_DAY, MAX_LIST_TITLE, MAX_TITLE, SETTING, SHARE_WAIT_MS } from './constants';
import { COUNTABLES } from './content/packing.data';
import { itemRowsOf, listRowsOf, overridesOf } from './hooks';
import type { ListRowData } from './hooks';
import { planAdd, planGroceryRename, planSetUnit, routeByHint } from './logic/add';
import type { AddContext, AddInput, AddOutcome } from './logic/add';
import { stepOf } from './logic/amounts';
import { claimDibs, holderOf, nextLocalMidnight } from './logic/dibs';
import type { ClaimResult } from './logic/dibs';
import { createDigester, digestAllowed, digestMessage, digestSpent } from './logic/digest';
import type { DigestLog } from './logic/digest';
import { EMPTY_FLARE_LOG, flareGate, flareSpent } from './logic/flare';
import { selectPurge } from './logic/housekeeping';
import { lastPos } from './logic/itemState';
import type { ItemRow } from './logic/itemState';
import { normOf } from './logic/names';
import { planRescale, scaleFresh } from './logic/packing';
import { isActiveRun, pingAllowed, planEndRun, planRunRepairs, planStartRun, runProgress } from './logic/run';
import type { RunProgress } from './logic/run';
import { sectionFor } from './logic/sections';
import { seedOps } from './logic/seed';
import { autoSweepTargets, planSweep, planUncheckAll, planUnsweep, tickPatch, undoTickPatch, untickPatch } from './logic/sweep';
import { instantiate, snapshotTemplate } from './logic/templates';
import { planComplete, planUndoComplete } from './logic/todo';
import type { CompletePlan } from './logic/todo';
import { doneRef, itemRef, listRef, routes, runRef } from './refs';
import type {
  DoneDoc, FlareLog, HistoryDoc, ItemDoc, ListDoc, ListKind, LocalDay, RunDoc, SectionId, SectionOverrideDoc, TripTag,
} from './types';

export interface Scope { me: Member; partner: Member | null; today: LocalDay }

const BATCH_MAX = 90;
const REVEALS_AT_ONCE = 12;
const json = (v: unknown): Json => v as Json;

/** Send operations in batches; a refused write is rolled back and reported by the platform. */
async function send(ops: readonly BatchOp[]): Promise<void> {
  for (let i = 0; i < ops.length; i += BATCH_MAX) await db.batch(ops.slice(i, i + BATCH_MAX));
}

/** A write nobody waits for. */
export function later(work: Promise<unknown>): void {
  work.catch((error: unknown) => console.warn('us-lists: a write failed', error));
}

const flareKey = (id: string, at: number): string => `${FEATURE}:flare:${id}:${at}`;
const callKey = (runId: string): string => `${FEATURE}:lastcall:${runId}`;

const RATES = new Map(COUNTABLES.map(([title, rate]) => [normalizeName(title), rate]));
export const countableRate = (title: string): 1 | 0.5 | undefined => RATES.get(normalizeName(title));

const memberTag = (id: string): string => id.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 34);
export const buyId = (title: string, isPrivate: boolean, me: string): string => nameId(isPrivate ? `buy-${memberTag(me)}` : 'buy', title);

const itemsOf = (listId: string): ItemRow[] => itemRowsOf(db.list<ItemDoc>(COLL.items)).filter((r) => r.data.listId === listId);
const liveLists = (): ListRowData[] => listRowsOf(db.list<ListDoc>(COLL.lists)).filter((l) => l.data.deletedAt == null);
const createOpts = (isPrivate: boolean): { private: true } | undefined => (isPrivate ? { private: true } : undefined);

/** Things only the add digest needs to know at the moment it fires, long after the add itself. */
const live: { scope: Scope | null; partnerAt: string | null } = { scope: null, partnerAt: null };
export function setLive(scope: Scope, partnerAt: string | null): void {
  live.scope = scope;
  live.partnerAt = partnerAt;
}

const digester = createDigester((burst) => {
  const { scope, partnerAt } = live;
  const list = db.get<ListDoc>(COLL.lists, burst.listId);
  if (!scope?.partner || !list?.data || list.private || list.data.deletedAt != null) return;
  const path = link(FEATURE, routes.list(burst.listId));
  const log = settings.getMine<DigestLog | null>(SETTING.digests, null);
  if (!digestAllowed(burst, partnerAt, path, log, scope.today)) return;
  later(settings.setMine(SETTING.digests, digestSpent(log, scope.today)));
  later(notify.partner({
    feature: FEATURE, kind: 'info', link: path, key: `${FEATURE}:digest:${burst.listId}:${burst.start}`,
    ...digestMessage(scope.me.name, list.data.title, burst.titles),
  }));
}, now);
/** End every open burst of adds now: the list was left, or the phone went to sleep. */
export const flushDigests = (): void => digester.flush();

const countedTicks = new Set<string>();
/** Completions this phone wrote, to notice when the partner had already done the same turn. */
export const sharedTurns = new Set<string>();
/** Claims made without the server's word, to explain later if the partner was faster. */
export const hopefulClaims = new Set<string>();

export interface NewList {
  kind: ListKind;
  title: string;
  emoji: string;
  isPrivate: boolean;
  trip?: { nights: number; tags: TripTag[] };
  from?: UsRef;
  templateId?: string;
}

export function createActions(scope: Scope) {
  const { me, partner, today } = scope;

  function context(list: ListRowData, extra: { from?: UsRef; col?: Who } = {}): AddContext {
    const overrides = overridesOf(db.list<SectionOverrideDoc>(COLL.overrides));
    const { kind, trip } = list.data;
    const groupOf = (r: ItemRow): string => (kind === 'groceries' ? r.data.section ?? 'other' : kind === 'packing' ? r.data.col ?? '' : '');
    return {
      listId: list.id, kind, me: me.id, now: now(), today, isPrivate: list.isPrivate, newId, scaleFresh, countableRate,
      existing: (id) => db.get<ItemDoc>(COLL.items, id)?.data ?? undefined,
      lastPos: (group) => lastPos(itemsOf(list.id).filter((r) => r.view.visible && groupOf(r) === group)),
      sectionFor: (title) => sectionFor(title, overrides),
      nights: trip?.nights, ...extra,
    };
  }

  /** Add to one list. `digest: false` for things the partner is told about another way, or not at all. */
  function add(list: ListRowData, inputs: readonly AddInput[], extra: { from?: UsRef; col?: Who; digest?: boolean } = {}): AddOutcome[] {
    const { digest = true, ...ctx } = extra;
    const plan = planAdd(inputs, context(list, ctx));
    if (plan.ops.length) later(send(plan.ops));
    if (list.isPrivate) return plan.outcomes;
    for (const o of plan.outcomes) if (o.feedback === 'twin') moment('list.twin-add', { about: itemRef(o.id, o.title, list.data.emoji), quiet: true });
    if (digest && partner) {
      const run = list.data.runId ? db.get<RunDoc>(COLL.runs, list.data.runId)?.data : undefined;
      digester.add(list.id, plan.outcomes.filter((o) => o.feedback !== 'already' && o.feedback !== 'noted').map((o) => o.title), isActiveRun(list.data, list.data.runId ?? undefined, run, now()));
    }
    return plan.outcomes;
  }

  /** What the add bar hands over: '#list' hints go where they point, the rest stays here. */
  function quickAdd(list: ListRowData, results: readonly QuickAddResult[], col?: Who): { here: AddOutcome[]; elsewhere: { list: ListRowData; outcomes: AddOutcome[] }[] } {
    const lists = liveLists().filter((l) => l.data.archivedAt == null);
    const inputs: AddInput[] = results.map((r) => ({
      title: r.title, qty: r.qty, unit: r.unit, note: r.note, who: r.who, day: r.day, time: r.time, repeat: r.repeat, listHint: r.listHint,
    }));
    const routed = routeByHint(inputs, list.id, lists.map((l) => ({ id: l.id, title: l.data.title })));
    const out: ReturnType<typeof quickAdd> = { here: [], elsewhere: [] };
    for (const [listId, group] of routed) {
      const target = listId === list.id ? list : lists.find((l) => l.id === listId);
      if (!target) continue;
      const outcomes = add(target, group, target.id === list.id ? { col } : {});
      if (target.id === list.id) out.here = outcomes;
      else out.elsewhere.push({ list: target, outcomes });
    }
    return out;
  }

  function createList(input: NewList, items: readonly AddInput[] = []): string {
    const id = newId();
    const data: ListDoc = {
      kind: input.kind, title: input.title.trim().slice(0, MAX_LIST_TITLE), emoji: input.emoji, pos: keyBetween(lastPos(liveLists()), null),
    };
    if (input.trip) data.trip = input.trip;
    if (input.from) data.from = input.from;
    if (input.templateId) data.templateId = input.templateId;
    later(db.set(COLL.lists, id, data, createOpts(input.isPrivate)));
    if (items.length) {
      const known = (t: string): SectionId => sectionFor(t, overridesOf(db.list<SectionOverrideDoc>(COLL.overrides)));
      // A template remembers sections, but what the Raft has learned since wins.
      const fresh = items.map((it) => (it.section && known(it.title) !== 'other' ? { ...it, section: undefined } : it));
      add({ id, data, pending: true, rev: 0, isPrivate: input.isPrivate }, fresh, { from: input.from, digest: false });
    }
    return id;
  }

  /** A ticked or removed row takes its flare notice with it. */
  const lowerFlare = (row: ItemRow): void => {
    if (row.data.flare && !row.isPrivate) later(notify.clear(flareKey(row.id, row.data.flare.at)));
  };
  const endCall = (run: { id: string; data: RunDoc }): void => {
    if (run.data.pingSent) later(notify.clear(callKey(run.id)));
  };
  const patchItem = (id: string, patch: Partial<Record<keyof ItemDoc, unknown>>): void => later(db.merge(COLL.items, id, json(patch)));
  const patchList = (id: string, patch: Partial<Record<keyof ListDoc, unknown>>): void => later(db.merge(COLL.lists, id, json(patch)));

  /** Tick; the returned function takes it back exactly. */
  function tick(list: ListRowData, row: ItemRow): () => void {
    patchItem(row.id, tickPatch(me.id, now()) as Partial<Record<keyof ItemDoc, unknown>>);
    lowerFlare(row);
    const once = `${row.id}:${today}`;
    if (!countedTicks.has(once)) {
      countedTicks.add(once);
      moment('list.ticked', { about: list.isPrivate ? undefined : itemRef(row.id, row.data.title), quiet: true });
    }
    return () => patchItem(row.id, undoTickPatch(row.data) as Partial<Record<keyof ItemDoc, unknown>>);
  }
  /** Back on the list, also when the basket it was in has been cleared in the meantime. */
  const untick = (row: ItemRow): void =>
    patchItem(row.id, { ...(untickPatch() as Partial<Record<keyof ItemDoc, unknown>>), ...(row.view.cleared ? { clearedAt: null } : {}) });

  function complete(list: ListRowData, row: ItemRow): { plan: CompletePlan; undo(): void } {
    const known = (id: string): DoneDoc | undefined => {
      const d = db.get<HistoryDoc>(COLL.history, id)?.data;
      return d?.kind === 'done' ? d : undefined;
    };
    const plan = planComplete(row.id, row.data, me.id, now(), today, { isPrivate: list.isPrivate, existing: known });
    const before = known(plan.doneId);
    later(send(plan.ops));
    lowerFlare(row);
    if (partner && !list.isPrivate) sharedTurns.add(plan.doneId);
    // Undone and done again is the same turn: it counted the first time.
    if (!before) moment('list.todo-done', { about: list.isPrivate ? undefined : doneRef(plan.doneId, row.data.title, list.data.emoji) });
    return {
      plan,
      undo: () => {
        undoComplete(plan.doneId);
        if (row.data.flare) patchItem(row.id, { flare: row.data.flare });
      },
    };
  }
  function undoComplete(id: string): void {
    const done = db.get<HistoryDoc>(COLL.history, id)?.data;
    if (done?.kind === 'done') later(send(planUndoComplete(id, done, db.get<ItemDoc>(COLL.items, done.itemId)?.data ?? undefined, now())));
  }

  /** Clear the basket (or ticked rows). Returns the way back. */
  function sweep(list: ListRowData, rows: readonly ItemRow[]): () => void {
    const batches = planSweep(rows, {
      now: now(), today, history: list.data.kind === 'groceries', isPrivate: list.isPrivate,
      historyId: (title) => buyId(title, list.isPrivate, me.id),
      existingHistory: (id) => {
        const d = db.get<HistoryDoc>(COLL.history, id)?.data;
        return d?.kind === 'buy' ? d : undefined;
      },
    });
    later((async () => {
      for (const ops of batches) await db.batch(ops);
    })());
    return () => later(send(planUnsweep(rows)));
  }

  function uncheckAll(rows: readonly ItemRow[]): () => void {
    const { ops, undo } = planUncheckAll(rows);
    later(send(ops));
    return () => later(send(undo));
  }

  function remember(title: string, section: SectionId): BatchOp {
    return {
      op: 'merge', coll: COLL.overrides, id: nameId('sec', title),
      patch: { norm: normOf(title), title, section, at: now() },
    };
  }

  /** Put a row before `index` of a group's rows (in display order, without the row itself). */
  function place(list: ListRowData, row: ItemRow, group: readonly ItemRow[], index: number, to: { section?: SectionId; col?: Who } = {}): void {
    const { keys, fixes } = keyAt(group.map((r) => ({ id: r.id, pos: r.data.pos })), index);
    const patch: Record<string, Json> = { pos: keys[0] };
    const ops: BatchOp[] = fixes.map((f) => ({ op: 'merge', coll: COLL.items, id: f.id, patch: { pos: f.pos } }));
    if (to.section && to.section !== row.data.section) {
      patch.section = to.section;
      if (!list.isPrivate) ops.push(remember(row.data.title, to.section));
    }
    if (to.col) patch.col = to.col;
    later(send([{ op: 'merge', coll: COLL.items, id: row.id, patch }, ...ops]));
  }
  function setSection(list: ListRowData, row: ItemRow, section: SectionId): void {
    const group = itemsOf(list.id).filter((r) => r.view.visible && r.id !== row.id && (r.data.section ?? 'other') === section);
    later(send([
      { op: 'merge', coll: COLL.items, id: row.id, patch: { section, pos: keyBetween(lastPos(group), null) } },
      ...(list.isPrivate ? [] : [remember(row.data.title, section)]),
    ]));
  }
  function setPane(list: ListRowData, row: ItemRow, col: Who): void {
    const group = itemsOf(list.id).filter((r) => r.view.visible && r.id !== row.id && r.data.col === col);
    patchItem(row.id, { col, pos: keyBetween(lastPos(group), null) });
  }

  /** Rename; a grocery id encodes its name, so there the row may move. Returns the id it ends up on. */
  function rename(list: ListRowData, row: ItemRow, title: string): string {
    const clean = title.replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE);
    if (!clean || clean === row.data.title) return row.id;
    if (list.data.kind !== 'groceries') {
      later(patchKeepingPrev<ItemDoc>(COLL.items, row.id, 'title', clean, me.id));
      patchItem(row.id, { norm: normOf(clean) });
      return row.id;
    }
    const plan = planGroceryRename(row.id, clean, context(list));
    if (!plan) return row.id;
    later(send(plan.ops));
    return plan.id;
  }

  const setNote = (row: ItemRow, note: string): void => later(patchKeepingPrev<ItemDoc>(COLL.items, row.id, 'note', note.trim(), me.id));
  /** The stepper: counted on the server, so both phones' taps add up. It stops at the smallest sensible amount. */
  function bump(row: ItemRow, by: 1 | -1): void {
    const delta = stepOf({ qty: row.view.qty ?? 1, unit: row.view.unit }, by);
    if (delta !== 0) later(db.inc(COLL.items, row.id, 'adj', delta));
  }
  const setUnit = (row: ItemRow, unit: string): void => later(send(planSetUnit(row, unit)));

  const removeItem = (row: ItemRow): (() => void) => {
    lowerFlare(row);
    later(softDelete(COLL.items, row.id, me.id));
    return () => later(restore(COLL.items, row.id));
  };
  const removeList = (id: string): (() => void) => {
    later(softDelete(COLL.lists, id, me.id));
    return () => later(restore(COLL.lists, id));
  };

  function claim(list: ListRowData, row: ItemRow): Promise<ClaimResult> {
    const until = list.data.kind === 'packing' ? null : nextLocalMidnight(now(), deviceZone());
    return claimDibs(me.id, until, {
      read: () => {
        const d = db.get<ItemDoc>(COLL.items, row.id);
        return d?.data ? { rev: d.rev, pending: d.pending, dibs: d.data.dibs } : undefined;
      },
      casMerge: (patch, ifRev) => db.merge(COLL.items, row.id, json(patch), { ifRev }),
      merge: (patch) => {
        hopefulClaims.add(row.id);
        return db.merge(COLL.items, row.id, json(patch));
      },
      flush: () => db.flush(),
      now,
      wait: (ms) => new Promise((done) => setTimeout(done, ms)),
    });
  }
  const letGo = (row: ItemRow): void => {
    hopefulClaims.delete(row.id);
    patchItem(row.id, { dibs: null });
  };
  /** After a sync: did the partner win a claim this phone had only hoped for? */
  function lostClaim(row: ItemRow): boolean {
    if (!hopefulClaims.has(row.id) || row.pending) return false;
    hopefulClaims.delete(row.id);
    const holder = holderOf(row.data.dibs, now());
    return holder !== null && holder !== me.id;
  }

  function startRun(list: ListRowData, runs: readonly { id: string; data: RunDoc }[]): { id: string; pinged: boolean } {
    const id = newId();
    const pinged = pingAllowed(runs.map((r) => r.data), list.id, me.id, now(), !list.isPrivate, partner !== null);
    later(send(planStartRun(id, list.id, me.id, now(), pinged, list.isPrivate)));
    if (pinged) {
      later(notify.partner({
        feature: FEATURE, kind: 'nudge', title: `${me.name} is heading out 🛶`, body: `Last call for ${list.data.title}. Three minutes.`,
        link: link(FEATURE, routes.list(list.id)), key: callKey(id),
      }));
    }
    return { id, pinged };
  }
  function endRun(list: ListRowData, run: { id: string; data: RunDoc }, outcome: 'landed' | 'cancelled'): RunProgress {
    const progress = runProgress(itemsOf(list.id), run.data);
    if (db.get<RunDoc>(COLL.runs, run.id)?.data?.endedAt != null) return progress; // the other phone landed it first
    endCall(run);
    later(closeRun(planEndRun(run.id, list.id, me.id, now(), outcome, progress)).then((first) => {
      if (!first || outcome !== 'landed' || progress.got < 3) return;
      // A private list earns the same and never makes a feed line.
      moment('list.run-landed', list.isPrivate ? { noFeed: true } : { about: runRef(run.id, list.data.title, list.data.emoji) });
    }));
    return progress;
  }
  /**
   * Both of us may press Landed at the same moment; only the phone whose word arrives first has ended the run.
   * Without a connection there is nobody to ask, so the run simply ends here.
   */
  async function closeRun([end, letGoOfIt]: ReturnType<typeof planEndRun>): Promise<boolean> {
    const doc = db.get<RunDoc>(COLL.runs, end.id);
    if (doc && !doc.pending && connection.get().online) {
      let first = false as boolean;
      try {
        await db.update<RunDoc>(COLL.runs, end.id, (cur) => {
          first = cur !== undefined && cur.endedAt == null;
          return first ? { ...cur!, ...(end.patch as Partial<RunDoc>) } : undefined;
        });
        if (first) await db.batch([letGoOfIt]);
        return first;
      } catch (error) {
        if (!(error instanceof OfflineError)) throw error;
      }
    }
    await db.batch([end, letGoOfIt]);
    return true;
  }
  function repairRuns(list: ListRowData, runs: readonly { id: string; data: RunDoc }[]): void {
    const ops = planRunRepairs({ id: list.id, runId: list.data.runId }, runs, me.id, now());
    if (!ops.length) return;
    later(send(ops));
    for (const op of ops) {
      const run = op.coll === COLL.runs ? runs.find((r) => r.id === op.id) : undefined;
      if (run) endCall(run);
    }
  }

  /** Add (or reuse) one row, pin it, and ping if today still has a flare in it. */
  function flare(list: ListRowData, input: AddInput | ItemRow): { title: string; pinged: boolean; spent: boolean } {
    const at = now();
    let id: string;
    let title: string;
    if ('view' in input) {
      id = input.id;
      title = input.data.title;
    } else {
      const [outcome] = add(list, [input], { digest: false });
      if (!outcome) return { title: '', pinged: false, spent: false };
      ({ id, title } = outcome);
    }
    patchItem(id, { flare: { by: me.id, at } });
    const log = settings.getMine<FlareLog>(SETTING.flares, EMPTY_FLARE_LOG);
    const pinged = partner !== null && !list.isPrivate && flareGate(log, today, at);
    if (pinged) {
      later(settings.setMine(SETTING.flares, flareSpent(log, today, at)));
      later(notify.partner({
        feature: FEATURE, kind: 'nudge', title: `${me.name} sent a flare 🚩`, body: title,
        link: link(FEATURE, routes.item(list.id, id)), key: flareKey(id, at),
      }));
    }
    return { title, pinged, spent: log.day === today && log.count >= FLARES_PER_DAY };
  }

  function star(title: string, section: SectionId, isPrivate: boolean, on: boolean): void {
    const id = buyId(title, isPrivate, me.id);
    const exists = db.get(COLL.history, id) !== undefined;
    const patch = on ? { kind: 'buy', title, norm: normOf(title), section, star: true, starAt: now() } : { star: false };
    if (on || exists) later(db.merge(COLL.history, id, patch, exists ? undefined : createOpts(isPrivate)));
  }

  function saveTemplate(list: ListRowData, title: string): void {
    const doc = snapshotTemplate(list.data, itemsOf(list.id), 'saved', now(), { title: title.trim().slice(0, MAX_LIST_TITLE) || list.data.title });
    later(db.set(COLL.templates, newId(), doc, createOpts(list.isPrivate)));
  }
  /** Archive a trip and keep its snapshot; both having packed everything is a small moment for the Raft. */
  function archive(list: ListRowData): void {
    const rows = itemsOf(list.id).filter((r) => r.view.visible);
    patchList(list.id, { archivedAt: now() });
    if (list.data.kind !== 'packing' || rows.length === 0) return;
    later(db.set(COLL.templates, `trip.${list.id}`, snapshotTemplate(list.data, rows, 'trip', now()), createOpts(list.isPrivate)));
    const packers = new Set(rows.map((r) => (r.data.done ? r.data.doneBy : null)));
    if (!list.isPrivate && partner && !packers.has(null) && packers.has(me.id) && packers.has(partner.id)) {
      moment('list.packed', { about: listRef(list.id, list.data.title, list.data.emoji), text: `packed for ${list.data.title}` });
    }
  }
  function setTrip(list: ListRowData, trip: { nights: number; tags: TripTag[] }, rescale: boolean): void {
    const old = list.data.trip?.nights ?? trip.nights;
    patchList(list.id, { trip });
    if (rescale) later(send(planRescale(itemsOf(list.id), old, trip.nights)));
  }

  /**
   * Everything of mine that hangs on a list and is still hidden: its rows, finished turns, runs and trip snapshot.
   * My partner's phone writes to those very documents, and is refused as long as they are private. What I bought
   * for myself (`buy-…`) belongs to no list and stays mine.
   */
  async function hiddenParts(listId: string): Promise<[coll: string, id: string][]> {
    await Promise.all([COLL.items, COLL.history, COLL.runs, COLL.templates].map((c) => db.load(c)));
    const mine = <T>(coll: string, belongs: (id: string, data: T) => boolean): [string, string][] =>
      db.list<T>(coll).filter((d) => d.private && d.rev > 0 && d.data && belongs(d.id, d.data)).map((d) => [coll, d.id]);
    return [
      ...mine<ItemDoc>(COLL.items, (_, d) => d.listId === listId),
      ...mine<HistoryDoc>(COLL.history, (_, d) => d.kind === 'done' && d.listId === listId),
      ...mine<RunDoc>(COLL.runs, (_, d) => d.listId === listId),
      ...mine(COLL.templates, (id) => id === `trip.${listId}`),
    ];
  }
  async function revealParts(listId: string): Promise<void> {
    const parts = await hiddenParts(listId);
    for (let i = 0; i < parts.length; i += REVEALS_AT_ONCE) {
      await Promise.all(parts.slice(i, i + REVEALS_AT_ONCE).map(([coll, id]) => db.reveal(coll, id)));
    }
  }
  /**
   * One way: the parts first, then the list, so the partner sees all of it or none. It happens now or not at all:
   * without a connection it rejects, and nothing is left behind that would share the list later on its own.
   */
  async function share(list: ListRowData): Promise<void> {
    if (!connection.get().online) throw new OfflineError();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tooLong = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new OfflineError()), SHARE_WAIT_MS);
    });
    try {
      await Promise.race([db.flush(), tooLong]);
    } finally {
      clearTimeout(timer);
    }
    await revealParts(list.id);
    await db.reveal(COLL.lists, list.id);
  }
  /** A share that was cut short: on opening a shared list, show whatever of mine is still hidden. */
  async function finishShare(list: ListRowData): Promise<void> {
    if (!list.isPrivate && connection.get().online) await revealParts(list.id);
  }
  function duplicatePrivate(list: ListRowData): string {
    const snap = snapshotTemplate(list.data, itemsOf(list.id), 'saved', now(), { dated: true });
    const items = instantiate(snap, { me: me.id, partner: partner?.id ?? null });
    return createList({ kind: list.data.kind, title: list.data.title, emoji: list.data.emoji, isPrivate: true, trip: list.data.trip ?? undefined }, items);
  }

  return {
    add, quickAdd, createList, patchItem, patchList, tick, untick, complete, undoComplete, sweep, uncheckAll, place, setSection,
    setPane, rename, setNote, bump, setUnit, removeItem, removeList, claim, letGo, lostClaim, startRun, endRun, repairRuns, flare,
    star, saveTemplate, archive, setTrip, share, finishShare, duplicatePrivate,
    restoreItem: (id: string): void => later(restore(COLL.items, id)),
    restoreList: (id: string): void => later(restore(COLL.lists, id)),
    renameTemplate: (id: string, title: string): void => later(db.merge(COLL.templates, id, { title: title.trim().slice(0, MAX_LIST_TITLE) })),
    removeTemplate: (id: string): (() => void) => {
      later(softDelete(COLL.templates, id, me.id));
      return () => later(restore(COLL.templates, id));
    },
    autoSweep: (list: ListRowData): void => {
      if (list.data.kind !== 'groceries') return;
      const old = autoSweepTargets(itemsOf(list.id), now());
      if (old.length) sweep(list, old);
    },
  };
}
export type Actions = ReturnType<typeof createActions>;

/** First open ever: the two lists everyone starts with. Both phones may do this at once and still agree. */
export async function seedOnce(): Promise<void> {
  // Both must be current first, or a phone that joins later could put the default titles back.
  await Promise.all([db.load(COLL.lists), db.load('core.settings')]);
  if (settings.getSpace<boolean>(SETTING.seeded, false)) return;
  const ops = seedOps((id) => db.get(COLL.lists, id) !== undefined);
  if (ops.length) await db.batch(ops);
  await settings.setSpace(SETTING.seeded, true);
}

/** Once per phone per day, hard-delete what has been gone for months. */
export async function housekeeping(today: LocalDay): Promise<void> {
  const key = `${FEATURE}.housekept`;
  if (getPref<string>(key, '') === today) return;
  await Promise.all([COLL.lists, COLL.items, COLL.history, COLL.runs].map((c) => db.load(c)));
  setPref(key, today);
  const targets = selectPurge({
    lists: db.list<ListDoc>(COLL.lists), items: db.list<ItemDoc>(COLL.items),
    history: db.list<HistoryDoc>(COLL.history), runs: db.list<RunDoc>(COLL.runs),
  }, now(), today);
  for (const t of targets) await db.del(t.coll, t.id);
}
