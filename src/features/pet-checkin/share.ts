// Share, lower, withdraw (spec 4.5). Every partner-visible write of this module is planned here, as plain data,
// so it can be unit-tested and so withdrawal stays traceless. The executor lives in store.ts.
import type { BatchOp, Json } from '@/core/sdk';
import { daysBetween } from './days';
import { sameSky, skyCandidates, skyFor } from './sky';
import type {
  Entry, EntryRow, KeptReaction, LocalDay, MemberId, ReactionRow, SeaState, ShareLevel, SharedEntry, SharedRow, Sky,
  WishChip,
} from './types';

export const SHARE_KEEP_DAYS = 60;
export const KEPT_MAX = 4;
export const PRUNE_PER_OPEN = 20;

export const COLL = {
  shared: 'pet-checkin.shared',
  sky: 'pet-checkin.sky',
  reactions: 'pet-checkin.reactions',
  entries: (dayOrMonth: string): string => `pet-checkin.entries.${dayOrMonth.slice(0, 7)}`,
} as const;

/**
 * Every write to an entry says "private", not only the one that creates it. A merge on a document that another
 * device of mine has just deleted creates it anew, and a new document is visible to both unless it says otherwise.
 */
export const keepPrivate = (ops: readonly BatchOp[]): BatchOp[] => ops.map((o) =>
  (o.op === 'set' || o.op === 'merge') && o.coll.startsWith('pet-checkin.entries.') ? { ...o, opts: { ...o.opts, private: true } } : o);

export const shareKey = (entryId: string): string => `pet-checkin:share:${entryId}`;
export const reactKey = (entryId: string): string => `pet-checkin:react:${entryId}`;
export const answerKey = (entryId: string): string => `pet-checkin:answer:${entryId}`;

/** The partner-visible copy: a strict whitelist. Never x, y, careId, kept, editedAt or anything else. */
export function buildShared(e: Entry, by: MemberId): SharedEntry {
  const wish: WishChip = e.wish ?? 'nothing';
  const out: SharedEntry = { v: 1, by, day: e.day, at: e.at, state: e.state, tags: [...e.tags], wish };
  if (e.word) out.word = e.word;
  if (e.note && e.includeNote !== false) out.note = e.note;
  if (e.oneThing && wish === 'one-thing') out.oneThing = e.oneThing;
  if (e.intent) out.intent = e.intent;
  return out;
}

export interface EntryEdit {
  x?: number;
  y?: number;
  state?: SeaState;
  word?: string | null;
  wordCustom?: boolean;
  tags?: string[];
  note?: string | null;
}
export interface ShareNext {
  share: ShareLevel;
  wish?: WishChip;
  oneThing?: string;
  includeNote?: boolean;
  edit?: EntryEdit;
}
export interface PlanInput {
  entry: EntryRow;
  next: ShareNext;
  /** All my entries with at > now − 12 h, including this one when it already exists. */
  myRecent: readonly EntryRow[];
  /** Reactions on this entry. */
  reactions: readonly ReactionRow[];
  now: number;
  me: MemberId;
  /** The sky document as it is now, so an unchanged sky is never rewritten. */
  currentSky?: Sky | null;
  /** The entry does not exist yet: write it whole, as a private document. */
  create?: boolean;
}
export interface Plan {
  ops: BatchOp[];
  notify?: 'share';
  /** Notification keys to clear. */
  clear: string[];
  /** The entry as it will be after the plan. */
  entry: EntryRow;
  /** undefined = the sky document is left alone; otherwise what it becomes. */
  sky?: Sky | null;
}

const json = (v: unknown): Json => JSON.parse(JSON.stringify(v)) as Json;
const body = (row: EntryRow): Entry => {
  const { id: _id, ...rest } = row;
  return rest;
};

function applyNext(entry: EntryRow, next: ShareNext): EntryRow {
  const after: EntryRow = { ...entry, tags: [...entry.tags] };
  const edit = next.edit;
  if (edit) {
    if (edit.x !== undefined) after.x = edit.x;
    if (edit.y !== undefined) after.y = edit.y;
    if (edit.state !== undefined) after.state = edit.state;
    if (edit.word !== undefined) {
      if (edit.word === null || edit.word === '') {
        delete after.word;
        delete after.wordCustom;
      } else {
        after.word = edit.word;
        if (edit.wordCustom) after.wordCustom = true;
        else delete after.wordCustom;
      }
    }
    if (edit.tags !== undefined) after.tags = [...new Set(edit.tags)].sort();
    if (edit.note !== undefined) {
      if (edit.note === null || edit.note === '') delete after.note;
      else after.note = edit.note;
    }
  }
  after.share = next.share;
  if (next.share === 'full') {
    after.wish = next.wish ?? entry.wish ?? 'nothing';
    const thing = (next.oneThing ?? entry.oneThing ?? '').trim();
    if (after.wish === 'one-thing' && thing) after.oneThing = thing;
    else delete after.oneThing;
    const include = next.includeNote ?? entry.includeNote;
    if (include === false) after.includeNote = false;
    else delete after.includeNote;
  } else {
    delete after.wish;
    delete after.oneThing;
    delete after.includeNote;
  }
  return after;
}

/** A JSON merge patch that turns `before` into `after` (top-level keys; removed keys become null). */
function diffPatch(before: Entry, after: Entry): Record<string, Json> {
  const patch: Record<string, Json> = {};
  const a = before as unknown as Record<string, unknown>;
  const b = after as unknown as Record<string, unknown>;
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (b[key] === undefined) {
      if (a[key] !== undefined) patch[key] = null;
    } else if (JSON.stringify(a[key]) !== JSON.stringify(b[key])) patch[key] = json(b[key]);
  }
  return patch;
}

/** Reactions folded into the private entry when a share ends: plain facts, newest four. */
export function foldKept(existing: readonly KeptReaction[] | undefined, reactions: readonly ReactionRow[]): KeptReaction[] {
  const folded: KeptReaction[] = reactions.map((r) => {
    const k: KeptReaction = { kind: r.kind, at: r.at };
    if (r.gesture) k.gesture = r.gesture;
    if (r.contentId) k.contentId = r.contentId;
    if (r.text) k.text = r.text;
    return k;
  });
  return [...(existing ?? []), ...folded].sort((p, q) => q.at - p.at).slice(0, KEPT_MAX);
}

function withdrawalOps(entryId: string, reactions: readonly ReactionRow[]): { ops: BatchOp[]; clear: string[] } {
  const ops: BatchOp[] = [{ op: 'del', coll: COLL.shared, id: entryId }];
  for (const r of reactions) if (r.entryId === entryId) ops.push({ op: 'del', coll: COLL.reactions, id: r.id });
  return { ops, clear: [shareKey(entryId), reactKey(entryId), answerKey(entryId)] };
}

function skyOps(recent: readonly EntryRow[], now: number, me: MemberId, currentSky: Sky | null | undefined): { ops: BatchOp[]; sky?: Sky | null } {
  const sky = skyFor(recent, now);
  if (sameSky(sky, currentSky ?? null)) return { ops: [] };
  if (sky) return { ops: [{ op: 'set', coll: COLL.sky, id: me, data: json(sky) }], sky };
  return { ops: [{ op: 'del', coll: COLL.sky, id: me }], sky: null };
}

/** One batch, no compare-and-set: it applies together and works offline. */
export function planSetShare(input: PlanInput): Plan {
  const { entry, next, reactions, now, me } = input;
  const wasFull = !input.create && entry.share === 'full';
  let after = applyNext(entry, next);
  const ops: BatchOp[] = [];
  const clear: string[] = [];
  const own = reactions.filter((r) => r.entryId === entry.id);

  let tail: BatchOp[] = [];
  if (after.share === 'full') {
    const shared = buildShared(after, me);
    if (!wasFull || JSON.stringify(shared) !== JSON.stringify(buildShared(entry, me))) {
      tail.push({ op: 'set', coll: COLL.shared, id: entry.id, data: json(shared) });
    }
  } else if (wasFull) {
    if (own.length) after = { ...after, kept: foldKept(entry.kept, own) };
    const w = withdrawalOps(entry.id, own);
    tail = w.ops;
    clear.push(...w.clear);
  }

  if (input.create) {
    ops.push({ op: 'set', coll: COLL.entries(after.day), id: entry.id, data: json(body(after)), opts: { private: true } });
  } else {
    const changed = diffPatch(body(entry), body(after));
    if (next.edit && Object.keys(changed).some((k) => k !== 'share' && k !== 'wish' && k !== 'oneThing' && k !== 'includeNote' && k !== 'kept')) {
      after = { ...after, editedAt: now };
      changed.editedAt = now;
    }
    if (Object.keys(changed).length) ops.push({ op: 'merge', coll: COLL.entries(entry.day), id: entry.id, patch: changed });
  }
  ops.push(...tail);

  const recent = [...input.myRecent.filter((e) => e.id !== entry.id), after];
  const s = skyOps(recent, now, me, input.currentSky);
  ops.push(...s.ops);

  const plan: Plan = { ops, clear, entry: after };
  if ('sky' in s) plan.sky = s.sky;
  if (after.share === 'full' && !wasFull) plan.notify = 'share';
  return plan;
}

/** Delete an entry: withdrawal steps when it was full, then the entry, then the sky from what remains. */
export function planDelete(input: Omit<PlanInput, 'next' | 'create'>): Plan {
  const { entry, reactions, now, me } = input;
  const ops: BatchOp[] = [];
  const clear: string[] = [];
  if (entry.share === 'full') {
    const w = withdrawalOps(entry.id, reactions);
    ops.push(...w.ops);
    clear.push(...w.clear);
  }
  ops.push({ op: 'del', coll: COLL.entries(entry.day), id: entry.id });
  const s = skyOps(input.myRecent.filter((e) => e.id !== entry.id), now, me, input.currentSky);
  ops.push(...s.ops);
  const plan: Plan = { ops, clear, entry };
  if ('sky' in s) plan.sky = s.sky;
  return plan;
}

/** "Take it down": lower every entry that feeds the sky to 'me' (withdrawing any that were full). */
export function planTakeDown(input: {
  myRecent: readonly EntryRow[]; reactions: readonly ReactionRow[]; now: number; me: MemberId; currentSky?: Sky | null;
}): { ops: BatchOp[]; clear: string[]; fullCount: number; sky?: Sky | null } {
  const candidates = skyCandidates(input.myRecent, input.now);
  let recent = [...input.myRecent];
  const currentSky = input.currentSky ?? null;
  const ops: BatchOp[] = [];
  const clear: string[] = [];
  for (const entry of candidates) {
    const plan = planSetShare({
      entry, next: { share: 'me' }, myRecent: recent, reactions: input.reactions, now: input.now, me: input.me, currentSky,
    });
    ops.push(...plan.ops.filter((o) => o.coll !== COLL.sky));
    clear.push(...plan.clear);
    recent = recent.map((e) => (e.id === entry.id ? plan.entry : e));
  }
  const out: { ops: BatchOp[]; clear: string[]; fullCount: number; sky?: Sky | null } = {
    ops, clear, fullCount: candidates.filter((e) => e.share === 'full').length,
  };
  const s = skyOps(recent, input.now, input.me, currentSky);
  ops.push(...s.ops);
  if ('sky' in s) out.sky = s.sky;
  return out;
}

/** My shared copies that have lived longer than 60 days (at most 20 per open, oldest first). */
export function dueForPrune(shared: readonly SharedRow[], today: LocalDay, me: MemberId): SharedRow[] {
  return shared
    .filter((s) => s.by === me && daysBetween(s.day, today) > SHARE_KEEP_DAYS)
    .sort((a, b) => a.at - b.at)
    .slice(0, PRUNE_PER_OPEN);
}

/**
 * Reconciliation only ever removes visibility: it emits deletes of partner-visible documents and downgrades of my
 * own entries to 'me'. Nothing is ever re-published.
 */
export function reconcile(input: {
  me: MemberId;
  /** My entries from the loaded shards. */
  myEntries: readonly EntryRow[];
  /** Months ('YYYY-MM') whose shard is loaded: a missing entry counts as missing only inside these. */
  loadedMonths: readonly string[];
  shared: readonly SharedRow[];
  reactions: readonly ReactionRow[];
  now: number;
  /** Leave reactions younger than this alone: their shared doc may still be on its way. */
  graceMs?: number;
  /** Entry ids that changed a moment ago (perhaps on another device of mine): judged on a later open. */
  settling?: ReadonlySet<string>;
}): { ops: BatchOp[]; clear: string[] } {
  const { me, myEntries, shared, reactions, now } = input;
  const grace = input.graceMs ?? 60_000;
  const ops: BatchOp[] = [];
  const clear: string[] = [];
  const byId = new Map(myEntries.map((e) => [e.id, e]));
  const loaded = new Set(input.loadedMonths);
  const sharedIds = new Set(shared.map((s) => s.id));
  const gone = new Set<string>();

  for (const s of shared) {
    if (s.by !== me || input.settling?.has(s.id) || !loaded.has(s.day.slice(0, 7))) continue;
    const entry = byId.get(s.id);
    if (entry && entry.share === 'full') continue;
    const w = withdrawalOps(s.id, reactions);
    ops.push(...w.ops);
    clear.push(...w.clear);
    gone.add(s.id);
  }
  for (const e of myEntries) {
    if (e.share === 'full' && !sharedIds.has(e.id) && !input.settling?.has(e.id)) {
      ops.push({ op: 'merge', coll: COLL.entries(e.day), id: e.id, patch: { share: 'me', wish: null, oneThing: null, includeNote: null } });
    }
  }
  for (const r of reactions) {
    if (gone.has(r.entryId) || sharedIds.has(r.entryId)) continue;
    if (r.at > now - grace) continue;
    ops.push({ op: 'del', coll: COLL.reactions, id: r.id });
  }
  return { ops, clear };
}
