// The shared chart: what is open, who cleared what, where the boats are, and the raise-only ledger.
import { CHAPTER_LEN } from './constants';
import { campaignChapters, chapterOf, lastLevelOf, slotOf } from './levels';
import type { Ledger, MapDoc, MemberId, ProgressDoc, RescueDoc } from './types';

export interface LevelMarks { mine?: ProgressDoc; theirs?: ProgressDoc; }

export interface Chart {
  /** Highest open level. */
  unlocked: number;
  highestCleared: number;
  /** The open level nobody has cleared yet, or null when the chart is capped and finished. */
  frontier: number | null;
  /** The level "Sail on" opens: the frontier, or the last open level when everything is charted. */
  next: number;
  marks: ReadonlyMap<number, LevelMarks>;
  boat: { me: number; partner: number | null };
  stars: { me: number; partner: number };
  threeStars: { me: number; partner: number };
  cleared: { me: number; partner: number };
  pairedCount: number;
  /** Campaign islands whose last level has been cleared by someone. */
  chaptersDone: number;
  /** Levels the partner has passed to me (open, not drifted). */
  passedToMe: ReadonlySet<number>;
  /** What the shared ledger should hold. */
  target: Ledger;
}

export interface ChartInput {
  map: Partial<MapDoc> | undefined;
  progress: readonly ProgressDoc[];
  rescues?: ReadonlyArray<Pick<RescueDoc, 'kind' | 'level' | 'from' | 'status' | 'expiresAt'>>;
  me: MemberId;
  partner: MemberId | null;
  campaignLen: number;
  openSea: boolean;
  now?: number;
}

export function deriveChart(input: ChartInput): Chart {
  const { me, partner, campaignLen, openSea } = input;
  const marks = new Map<number, LevelMarks>();
  let highestCleared = 0;
  let highestMine = 0;
  let highestTheirs = 0;
  const stars = { me: 0, partner: 0 };
  const threeStars = { me: 0, partner: 0 };
  const cleared = { me: 0, partner: 0 };
  let pairedCount = 0;

  for (const p of input.progress) {
    if (!p || !Number.isInteger(p.level) || p.level < 1) continue;
    const mine = p.member === me;
    const theirs = partner !== null && p.member === partner;
    if (!mine && !theirs) continue;                    // a member who left the Raft
    const entry = marks.get(p.level) ?? {};
    if (mine) entry.mine = p; else entry.theirs = p;
    marks.set(p.level, entry);
  }
  for (const [level, entry] of marks) {
    highestCleared = Math.max(highestCleared, level);
    if (entry.mine) {
      highestMine = Math.max(highestMine, level);
      stars.me += entry.mine.stars; cleared.me++;
      if (entry.mine.stars === 3) threeStars.me++;
    }
    if (entry.theirs) {
      highestTheirs = Math.max(highestTheirs, level);
      stars.partner += entry.theirs.stars; cleared.partner++;
      if (entry.theirs.stars === 3) threeStars.partner++;
    }
    if (entry.mine && entry.theirs) pairedCount++;
  }

  const ledgerFurthest = Number.isFinite(input.map?.furthest) ? Math.floor(input.map!.furthest!) : 1;
  const reach = Math.max(1, ledgerFurthest, highestCleared + 1);
  const unlocked = openSea ? reach : Math.min(reach, Math.max(1, campaignLen));
  const frontierCleared = marks.has(unlocked);
  const frontier = frontierCleared ? null : unlocked;

  // An island is done when the level after its last one is within reach (uncapped, so the last island counts).
  let chaptersDone = 0;
  const chapters = campaignChapters(campaignLen);
  for (let c = 0; c < chapters; c++) if (reach > lastLevelOf(c, campaignLen)) chaptersDone++;

  const passedToMe = new Set<number>();
  const at = input.now ?? 0;
  for (const r of input.rescues ?? []) {
    if (r.kind !== 'pass' || r.status !== 'open' || r.from === me) continue;
    if (input.now !== undefined && at > r.expiresAt) continue;
    if (!marks.has(r.level)) passedToMe.add(r.level);
  }

  return {
    unlocked, highestCleared, frontier, next: unlocked, marks,
    boat: { me: Math.min(unlocked, highestMine + 1), partner: partner === null ? null : Math.min(unlocked, highestTheirs + 1) },
    stars, threeStars, cleared, pairedCount, chaptersDone, passedToMe,
    target: { furthest: unlocked, paired: pairedCount, chapters: chaptersDone },
  };
}

export const EMPTY_LEDGER: Ledger = { furthest: 1, paired: 0, chapters: 0 };

export function ledgerOf(map: Partial<MapDoc> | undefined): Ledger {
  return {
    furthest: Math.max(1, Math.floor(map?.furthest ?? 1)),
    paired: Math.max(0, Math.floor(map?.paired ?? 0)),
    chapters: Math.max(0, Math.floor(map?.chapters ?? 0)),
  };
}

/**
 * Raise-only merge of the ledger toward a target. Returns undefined when nothing needs raising, so no write
 * happens; otherwise the next ledger and how far each field rose.
 */
export function raiseLedger(cur: Partial<Ledger> | undefined, target: Ledger): { next: Ledger; diff: Ledger } | undefined {
  const base = ledgerOf(cur as Partial<MapDoc> | undefined);
  const next: Ledger = {
    furthest: Math.max(base.furthest, Math.floor(target.furthest)),
    paired: Math.max(base.paired, Math.floor(target.paired)),
    chapters: Math.max(base.chapters, Math.floor(target.chapters)),
  };
  const diff: Ledger = {
    furthest: next.furthest - base.furthest,
    paired: next.paired - base.paired,
    chapters: next.chapters - base.chapters,
  };
  if (diff.furthest === 0 && diff.paired === 0 && diff.chapters === 0) return undefined;
  return { next, diff };
}

export function needsSettle(map: Partial<MapDoc> | undefined, target: Ledger): boolean {
  return raiseLedger(map, target) !== undefined;
}

/** Totals for one island (chapter card). */
export function chapterTotals(marks: ReadonlyMap<number, LevelMarks>, chapter: number, len: number):
  { me: number; partner: number; paired: number } {
  const out = { me: 0, partner: 0, paired: 0 };
  for (let n = chapter * CHAPTER_LEN + 1; n <= lastLevelOf(chapter, len); n++) {
    const m = marks.get(n);
    if (!m) continue;
    out.me += m.mine?.stars ?? 0;
    out.partner += m.theirs?.stars ?? 0;
    if (m.mine && m.theirs) out.paired++;
  }
  return out;
}

// ---------- chart geometry (pure, so the strip, the map and the tests agree) ----------

export const SEG_BANNER = 120;
export const NODE_ROW = 64;
export const SEG_HEIGHT = SEG_BANNER + CHAPTER_LEN * NODE_ROW;      // 888
export const NODE_EDGE = 44;
export const X_SLOTS = [0.5, 0.68, 0.8, 0.7, 0.5, 0.3, 0.2, 0.3, 0.5, 0.7, 0.78, 0.6] as const;

/** Horizontal fraction of level n's node; odd islands are mirrored so the route snakes. */
export function nodeXFrac(n: number): number {
  const f = X_SLOTS[slotOf(n)];
  return chapterOf(n) % 2 === 1 ? 1 - f : f;
}

/** Node centre inside its own segment: x from the left, y measured up from the segment's bottom edge. */
export function nodeXY(n: number, width: number): { x: number; yUp: number } {
  return { x: NODE_EDGE + nodeXFrac(n) * (width - 2 * NODE_EDGE), yUp: NODE_ROW / 2 + slotOf(n) * NODE_ROW };
}

/** Node centre measured up from the bottom of the whole chart (level 1's island is the bottom segment). */
export function nodeYUp(n: number): number {
  return chapterOf(n) * SEG_HEIGHT + NODE_ROW / 2 + slotOf(n) * NODE_ROW;
}
