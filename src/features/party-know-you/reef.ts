// The Discovery Reef: what a revealed answer turns into, what one viewer may see, and where the pieces stand.
import { rng } from '@/core/gamekit';
import { AREA_IDS } from './areas';
import { pickLabel } from './rules';
import type { KyResult } from './rules';
import type { AreaId, KyAreas, KyCoral, KyQuestion, KyShown, KyView } from './types';

export const coralId = (subject: string, cardId: string): string => `${subject}.${cardId}`;
export const subjectOf = (r: KyResult): string => (r.family === 'me' ? r.subject : 'us');

/** One keepsake per discovery, whoever saves it and however often: the id says which one it is. */
export function discoveryKeepsakeId(c: Pick<KyCoral, 'sessionId' | 'step' | 'subject'>, m0: string): string {
  return `kyk.${c.sessionId}.${c.step}.${c.subject === 'us' ? 'u' : c.subject === m0 ? 'a' : 'b'}`;
}

export interface CoralContext {
  sessionId: string;
  cardId: string;
  cardRev: number;
  area: AreaId;
  question: Pick<KyQuestion, 'reef' | 'options'>;
  /** Member ids and names, in member order. */
  members: readonly [string, string];
  names: [string, string];
  at: number;
  /** Bottle. */
  authorId?: string;
}

/** What a replaced coral said, in one line. */
export function coralText(c: KyCoral, members: readonly [string, string]): string {
  if (c.family === 'me') return c.answer?.text ?? '';
  return members.map((m) => c.views?.[m]?.text).filter(Boolean).join(' / ');
}

/**
 * The document for one result, or null when there is nothing to write: this session's coral is already there, a
 * later answer has replaced it, or it went back to the sea. Both phones build the same document.
 */
export function coralFromResult(r: KyResult, ctx: CoralContext, existing: KyCoral | undefined): KyCoral | null {
  if (r.kind === 'void') return null;
  if (existing && (existing.sessionId === ctx.sessionId || existing.at >= ctx.at)) return null;
  const doc: KyCoral = {
    v: 1, area: ctx.area, family: r.family, cardId: ctx.cardId, cardRev: ctx.cardRev, q: ctx.question.reef,
    subject: subjectOf(r), sessionId: ctx.sessionId, step: r.step, at: ctx.at,
  };
  if (ctx.authorId) doc.custom = { authorId: ctx.authorId };
  if (r.family === 'me') {
    const shown = (pick: NonNullable<typeof r.answer>): KyShown => ({ opt: pick.opt, text: pickLabel(ctx.question, pick, ctx.names) });
    doc.answer = shown(r.answer!);
    if (r.note) doc.note = r.note;
    if (r.guess) {
      doc.guess = shown(r.guess);
      doc.known = r.kind === 'insync';
    }
  } else {
    const views: Record<string, KyView> = {};
    for (const m of ctx.members) {
      const v = r.views[m];
      if (v) views[m] = { opt: v.pick.opt, text: pickLabel(ctx.question, v.pick, ctx.names), ...(v.note ? { note: v.note } : {}) };
    }
    doc.views = views;
    if (r.kind !== 'shared') doc.twin = r.kind === 'twin';
  }
  if (existing && !existing.removed) {
    const text = coralText(existing, ctx.members);
    if (text) doc.prev = { text, at: existing.at };
  }
  return doc;
}

export interface CoralRow { id: string; c: KyCoral }

/** Not returned to the sea, and not from a round whose reveal this viewer still has to watch. */
export function visibleCoral(all: readonly CoralRow[], unwatched: ReadonlySet<string>): CoralRow[] {
  return all.filter(({ c }) => !c.removed && !unwatched.has(c.sessionId));
}

/** Rounds of an area that would spoil a reveal, oldest coral first. */
export function hiddenSessions(all: readonly CoralRow[], unwatched: ReadonlySet<string>, area: AreaId): string[] {
  return [...new Set(all.filter(({ c }) => !c.removed && c.area === area && unwatched.has(c.sessionId))
    .sort((x, y) => x.c.at - y.c.at).map(({ c }) => c.sessionId))];
}

export interface ReefTotals { pieces: number; inSync: number; discoveries: number; areas: Record<AreaId, number> }

export function reefTotals(rows: readonly CoralRow[]): ReefTotals {
  const out: ReefTotals = { pieces: 0, inSync: 0, discoveries: 0, areas: Object.fromEntries(AREA_IDS.map((a) => [a, 0])) as Record<AreaId, number> };
  for (const { c } of rows) {
    out.pieces += 1;
    out.areas[c.area] = (out.areas[c.area] ?? 0) + 1;
    if (c.family === 'me') {
      if (c.known === true) out.inSync += 1;
      if (c.known === false) out.discoveries += 1;
    } else if (c.twin === true) out.inSync += 1;
    else if (c.twin === false) out.discoveries += 1;
  }
  return out;
}

/** Piece counts with and without what one round added: a replaced coral was already standing before it. */
export function growthOf(all: readonly CoralRow[], sessionId: string): { before: KyAreas; after: KyAreas } {
  const before: KyAreas = {};
  const after: KyAreas = {};
  for (const { c } of all) {
    if (c.removed) continue;
    after[c.area] = (after[c.area] ?? 0) + 1;
    if (c.sessionId !== sessionId || c.prev) before[c.area] = (before[c.area] ?? 0) + 1;
  }
  return { before, after };
}

export const FRESH_MS = 10 * 60_000;
/**
 * Pieces of each area from the last ten minutes: just revealed, or from a round whose reveal I have only now watched.
 * Whoever comes to a round later sees it grow too.
 */
export function freshPieces(rows: readonly CoralRow[], nowMs: number, watchedAt: ReadonlyMap<string, number> = new Map()): KyAreas {
  const out: KyAreas = {};
  for (const { c } of rows) if (nowMs - Math.max(c.at, watchedAt.get(c.sessionId) ?? 0) < FRESH_MS) out[c.area] = (out[c.area] ?? 0) + 1;
  return out;
}

// ---- Where the pieces stand ----------------------------------------------------------------------------------

export const SLOTS = 24;
export interface Slot {
  /** Foot of the piece, relative to the cluster's foot. */
  x: number;
  y: number;
  /** Lean in degrees. */
  lean: number;
  /** 0.8 to 1.2. */
  size: number;
  /** Which of the area's three tints. */
  tint: 0 | 1 | 2;
}

const cache = new Map<AreaId, readonly Slot[]>();
/** 24 fixed places per area, filled from the middle outwards, the same on every phone for good. */
export function slotsFor(area: AreaId): readonly Slot[] {
  const known = cache.get(area);
  if (known) return known;
  const r = rng(`ky-reef-${area}`);
  const slots: Slot[] = Array.from({ length: SLOTS }, (_, i) => {
    const reach = Math.sqrt((i + 0.5) / SLOTS);
    const side = i % 2 === 0 ? 1 : -1;
    const x = side * reach * 40 + (r.next() - 0.5) * 8;
    return {
      x: Math.round(x * 10) / 10,
      y: Math.round((r.next() * 9 - (1 - reach) * 7) * 10) / 10,
      lean: Math.round(x * 0.7 + (r.next() - 0.5) * 14),
      size: Math.round((1.14 - reach * 0.3 + (r.next() - 0.5) * 0.12) * 100) / 100,
      tint: r.int(0, 2) as 0 | 1 | 2,
    };
  });
  cache.set(area, slots);
  return slots;
}

export const fishFor = (pieces: number): number => Math.min(5, Math.max(0, Math.floor((pieces - SLOTS) / 8)));
