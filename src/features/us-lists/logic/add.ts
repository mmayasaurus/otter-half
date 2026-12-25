// The add planner (spec 4.3). Pure: given what is on the list and what was typed, it returns the batch
// operations to send and what to tell the user. Grocery ids derive from the name, so two phones adding "milk"
// write to the same document and each member only ever writes their own `adds` key.
import type { BatchOp, Json } from '@/core/sdk';
import type { UsRef, Who } from '@/kits/us-common-kit';
import { firstOccurrence, keyBetween, nameId, normalizeName } from '@/kits/us-plan-kit';
import type { RepeatRule } from '@/kits/us-plan-kit';
import { COLL, MAX_NOTE, MAX_TITLE, MAX_UNIT } from '../constants';
import type { ItemDoc, ListKind, LocalDay, MemberId, SectionId } from '../types';
import { cycleFloorOf, itemView } from './itemState';
import { applyPatch } from './patch';

export interface AddInput {
  title: string;
  qty?: number;
  unit?: string;
  note?: string;
  who?: Who;
  day?: LocalDay;
  time?: string;
  repeat?: RepeatRule;
  listHint?: string;
  /** packing / to-do templates carry these through */
  col?: Who;
  perNight?: boolean;
  section?: SectionId;
}

export type AddFeedback = 'new' | 'returned' | 'twin' | 'already' | 'bumped';
export interface AddOutcome { id: string; title: string; feedback: AddFeedback }
export interface AddPlan { ops: BatchOp[]; outcomes: AddOutcome[] }

export interface AddContext {
  listId: string;
  kind: ListKind;
  me: MemberId;
  now: number;
  today: LocalDay;
  /** the list is private: every created document carries { private: true } */
  isPrivate?: boolean;
  /** current item documents of this list by id (anything cached, visible or not) */
  existing(id: string): ItemDoc | undefined;
  /** greatest position key in a group ('produce', a pane's Who, or '' for flat lists) */
  lastPos(group: string): string | null;
  /** section resolver for groceries (overrides + bundled map) */
  sectionFor?(title: string): SectionId;
  /** fresh ids for non-grocery rows */
  newId?(): string;
  /** packing: the visible pane, the trip length, and the countable rates by normalised name */
  col?: Who;
  nights?: number;
  countableRate?(norm: string): 1 | 0.5 | undefined;
  scaleFresh?(nights: number, rate: 1 | 0.5): number;
  from?: UsRef;
}

/** Trim and cap what was typed; returns null when nothing usable is left. */
export function cleanInput(input: AddInput): AddInput | null {
  const title = input.title.replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE).trim();
  if (!title || !normalizeName(title)) return null;
  const qty = typeof input.qty === 'number' && Number.isFinite(input.qty) && input.qty > 0 ? input.qty : undefined;
  const unit = input.unit ? input.unit.trim().slice(0, MAX_UNIT) || undefined : undefined;
  const note = input.note ? input.note.trim().slice(0, MAX_NOTE) || undefined : undefined;
  return { ...input, title, qty, unit, note };
}

const optsFor = (ctx: AddContext, creating: boolean): { opts?: { private: true } } =>
  ctx.isPrivate && creating ? { opts: { private: true } } : {};

/** A timestamp for my add that is strictly after everything it must be newer than. */
function stampAt(ctx: AddContext, doc: ItemDoc | undefined): number {
  if (!doc) return ctx.now;
  return Math.max(ctx.now, cycleFloorOf(doc) + 1, (doc.doneAt ?? 0) + 1);
}

/**
 * Plan adds. Several inputs keep their typed order; the same grocery name typed twice in one go lands on one row.
 * Inputs whose title is empty after cleaning are skipped.
 */
export function planAdd(inputs: readonly AddInput[], ctx: AddContext): AddPlan {
  const ops: BatchOp[] = [];
  const outcomes: AddOutcome[] = [];
  const preview = new Map<string, ItemDoc>(); // my own writes within this plan
  const tails = new Map<string, string | null>();
  const nextPos = (group: string): string => {
    const last = tails.has(group) ? tails.get(group)! : ctx.lastPos(group);
    const pos = keyBetween(last, null);
    tails.set(group, pos);
    return pos;
  };
  const read = (id: string): ItemDoc | undefined => preview.get(id) ?? ctx.existing(id);
  const write = (id: string, patch: Json, creating: boolean): void => {
    ops.push({ op: 'merge', coll: COLL.items, id, patch, ...optsFor(ctx, creating) });
    preview.set(id, applyPatch<ItemDoc>(read(id), patch));
  };

  for (const raw of inputs) {
    const input = cleanInput(raw);
    if (!input) continue;
    if (ctx.kind === 'groceries') {
      outcomes.push(planGrocery(input, ctx, read, write, nextPos));
    } else {
      outcomes.push(planPlain(input, ctx, write, nextPos));
    }
  }
  return { ops, outcomes };
}

function planGrocery(
  input: AddInput,
  ctx: AddContext,
  read: (id: string) => ItemDoc | undefined,
  write: (id: string, patch: Json, creating: boolean) => void,
  nextPos: (group: string) => string,
): AddOutcome {
  const id = nameId(ctx.listId, input.title);
  const doc = read(id);
  const view = itemView(doc);
  const at = stampAt(ctx, doc);
  const q = input.qty;
  const u = input.unit;

  // Row 1: nothing there, or a past cycle (swept or removed) → a new cycle.
  if (!doc || !view || !view.visible) {
    // Shared lists resolve afresh, so a remembered drag on any list applies here too. A private list writes no
    // overrides, so its own document is the only place that remembers where the row was put.
    const section = input.section ?? (ctx.isPrivate ? doc?.section : null) ?? ctx.sectionFor?.(input.title) ?? doc?.section ?? 'other';
    const floor = doc ? cycleFloorOf(doc) : 0;
    const patch: Record<string, Json> = {
      listId: ctx.listId,
      title: input.title,
      norm: normalizeName(input.title),
      section,
      pos: nextPos(section),
      done: false,
      doneBy: null,
      adj: null,
      flare: null,
      dibs: null,
      deletedAt: null,
      deletedBy: null,
      movedTo: null,
      adds: { [ctx.me]: { at, qty: q ?? null, unit: u ?? null } },
    };
    // Keep the cycle boundary when a removed row is re-added: deletedAt is cleared (so the drawer forgets it)
    // and the floor moves into clearedAt, otherwise the partner's old add would count as fresh again.
    if (doc && floor > 0 && (doc.clearedAt ?? 0) < floor) patch.clearedAt = floor;
    if (input.note) patch.note = input.note;
    if (ctx.from) patch.from = ctx.from as unknown as Json;
    write(id, patch, !doc);
    return { id, title: input.title, feedback: 'new' };
  }

  const mine = view.adders.includes(ctx.me) ? doc.adds[ctx.me] : undefined;
  const myQty = typeof mine?.qty === 'number' ? mine.qty : undefined;
  const stamp: Record<string, Json> = { at };
  if (q != null) stamp.qty = (myQty ?? 0) + q;
  else if (!mine) stamp.qty = null;
  if (u != null) stamp.unit = u;
  else if (!mine) stamp.unit = null;

  // Row 2: in the basket → back to its section (doneAt stays, so older adds stop counting as fresh).
  if (doc.done) {
    const section = doc.section ?? 'other';
    write(id, { done: false, doneBy: null, pos: nextPos(section), adds: { [ctx.me]: stamp } }, false);
    return { id, title: doc.title, feedback: 'returned' };
  }
  // Row 3: open and I have not added it this cycle → a twin add.
  if (!mine) {
    write(id, { adds: { [ctx.me]: stamp } }, false);
    return { id, title: doc.title, feedback: 'twin' };
  }
  // Row 4: open, mine, nothing new to say.
  if (q == null) return { id, title: doc.title, feedback: 'already' };
  // Row 5: open, mine, a quantity typed → bump my own number (absolute; only I write my key).
  write(id, { adds: { [ctx.me]: stamp } }, false);
  return { id, title: doc.title, feedback: 'bumped' };
}

function planPlain(
  input: AddInput,
  ctx: AddContext,
  write: (id: string, patch: Json, creating: boolean) => void,
  nextPos: (group: string) => string,
): AddOutcome {
  if (!ctx.newId) throw new Error('us-lists: planAdd needs newId for this list kind');
  const id = ctx.newId();
  const norm = normalizeName(input.title);
  const patch: Record<string, Json> = {
    listId: ctx.listId,
    title: input.title,
    norm,
    done: false,
  };
  let qty = input.qty ?? null;
  let group = '';
  if (ctx.kind === 'todo') {
    const repeat = input.repeat ?? null;
    let due = input.day ?? null;
    if (repeat && !due) due = firstOccurrence(repeat, ctx.today);
    if (input.who) patch.who = input.who;
    if (due) patch.due = due;
    if (input.time) patch.time = input.time;
    if (repeat) patch.repeat = repeat as unknown as Json;
    qty = null;
  } else if (ctx.kind === 'packing') {
    const col = input.col ?? input.who ?? ctx.col ?? ctx.me;
    const rate = ctx.countableRate?.(norm);
    const perNight = input.perNight ?? rate != null;
    patch.col = col;
    patch.perNight = perNight;
    if (qty == null && rate != null && ctx.scaleFresh) qty = ctx.scaleFresh(ctx.nights ?? 1, rate);
    group = col;
  }
  patch.pos = nextPos(group);
  patch.adds = { [ctx.me]: { at: ctx.now, qty, unit: input.unit ?? null } };
  if (input.note) patch.note = input.note;
  if (ctx.from) patch.from = ctx.from as unknown as Json;
  write(id, patch, true);
  return { id, title: input.title, feedback: 'new' };
}

/**
 * Route parsed results by their `#list` hint (spec 4.3): a hint that matches exactly one visible list by
 * normalised-name prefix sends the item there; anything else stays on the current list.
 */
export function routeByHint<T extends { listHint?: string }>(
  inputs: readonly T[],
  currentListId: string,
  lists: readonly { id: string; title: string }[],
): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const input of inputs) {
    let target = currentListId;
    const hint = input.listHint ? normalizeName(input.listHint) : '';
    if (hint) {
      const hits = lists.filter((l) => normalizeName(l.title).startsWith(hint));
      if (hits.length === 1) target = hits[0].id;
    }
    const bucket = out.get(target);
    if (bucket) bucket.push(input);
    else out.set(target, [input]);
  }
  return out;
}

export interface RenamePlan { ops: BatchOp[]; id: string; moved: boolean; mergedInto: boolean }

/**
 * Rename a grocery row. The id encodes the name, so a real rename is a move: copy the row to the new id with my
 * add and retire the old one with `movedTo`. When the new name is already open the two rows merge by the add
 * table. A change that keeps the normalised name (capitals, plural) just patches the title.
 */
export function planGroceryRename(oldId: string, newTitleRaw: string, ctx: AddContext): RenamePlan | null {
  const old = ctx.existing(oldId);
  const cleaned = cleanInput({ title: newTitleRaw });
  if (!old || !cleaned) return null;
  const title = cleaned.title;
  const newDocId = nameId(ctx.listId, title);
  if (newDocId === oldId) {
    if (title === old.title) return { ops: [], id: oldId, moved: false, mergedInto: false };
    return { ops: [{ op: 'merge', coll: COLL.items, id: oldId, patch: { title } }], id: oldId, moved: false, mergedInto: false };
  }
  const oldView = itemView(old);
  const target = ctx.existing(newDocId);
  const targetView = itemView(target);
  const retire: BatchOp = { op: 'merge', coll: COLL.items, id: oldId, patch: { deletedAt: ctx.now, deletedBy: ctx.me, movedTo: newDocId } };

  if (target && targetView?.visible && !target.done) {
    // Merge into the open row: my add joins it, carrying the old row's quantity.
    const plan = planAdd([{ title: target.title, qty: oldView?.qty, unit: oldView?.unit }], ctx);
    return { ops: [...plan.ops, retire], id: newDocId, moved: true, mergedInto: true };
  }
  const plan = planAdd(
    [{ title, qty: oldView?.qty, unit: oldView?.unit, note: old.note ?? undefined, section: old.section && old.section !== 'other' ? old.section : undefined }],
    { ...ctx, lastPos: () => null },
  );
  // Keep the row where it was and carry what belongs to the thing rather than the name.
  const carry: Record<string, Json> = { pos: old.pos, done: old.done === true };
  if (old.done) {
    carry.doneAt = old.doneAt ?? ctx.now;
    carry.doneBy = old.doneBy ?? ctx.me;
  }
  if (old.flare) carry.flare = old.flare as unknown as Json;
  if (old.dibs) carry.dibs = old.dibs as unknown as Json;
  const ops = plan.ops.map((op) =>
    op.op === 'merge' && op.id === newDocId ? { ...op, patch: { ...(op.patch as Record<string, Json>), ...carry } } : op,
  );
  return { ops: [...ops, retire], id: newDocId, moved: true, mergedInto: false };
}
