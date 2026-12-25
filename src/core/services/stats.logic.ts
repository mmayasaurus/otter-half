// Per-member, per-feature play statistics and the head-to-head derived from both partners' documents. Pure.
import { fieldKey } from './ids';

export type PlayResult = 'win' | 'loss' | 'draw' | 'done';
export type Versus = 'partner' | 'ai' | 'solo';

export interface PlayRecord {
  result?: PlayResult;
  score?: number;
  vs?: Versus;
  mode?: string;
  /** Which scores are better. Default 'high'; use 'low' for times, moves or strokes. */
  best?: 'high' | 'low';
  /** Record this play only once (per member), e.g. a match id. */
  key?: string;
}

export interface Tally {
  plays: number;
  wins: number;
  losses: number;
  draws: number;
  /** Plays finished without a winner or loser (result 'done'). */
  done: number;
  /** Best score so far; null until a score has been recorded. */
  bestScore: number | null;
  /** Sum of every recorded score. */
  totalScore: number;
  /** How many plays carried a score (totalScore / scored = average). */
  scored: number;
}

/** One member's numbers for one feature (document `core.stats/<memberId>.<featureId>`). */
export interface StatsData extends Tally {
  member: string;
  feature: string;
  /** Epoch ms of the latest play; 0 when never played. */
  lastPlayedAt: number;
  /** Breakdown by opponent. */
  vs: Record<Versus, Tally>;
  /** Breakdown by mode name, for records that passed one. */
  modes: Record<string, Tally>;
}

export interface HeadToHead {
  /** Games against each other that I won. */
  me: number;
  /** Games against each other that my partner won. */
  partner: number;
  draws: number;
  /** me + partner + draws. */
  plays: number;
}

export function emptyTally(): Tally {
  return { plays: 0, wins: 0, losses: 0, draws: 0, done: 0, bestScore: null, totalScore: 0, scored: 0 };
}

export function emptyStats(member = '', feature = ''): StatsData {
  return {
    ...emptyTally(),
    member,
    feature,
    lastPlayedAt: 0,
    vs: { partner: emptyTally(), ai: emptyTally(), solo: emptyTally() },
    modes: {},
  };
}

function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function tallyOf(raw: unknown): Tally {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    plays: num(r.plays),
    wins: num(r.wins),
    losses: num(r.losses),
    draws: num(r.draws),
    done: num(r.done),
    bestScore: typeof r.bestScore === 'number' && Number.isFinite(r.bestScore) ? r.bestScore : null,
    totalScore: num(r.totalScore),
    scored: num(r.scored),
  };
}

/** A complete StatsData from whatever is stored (missing document, partly written document, older shape). */
export function normalizeStats(raw: unknown, member = '', feature = ''): StatsData {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const vs = (r.vs && typeof r.vs === 'object' ? r.vs : {}) as Record<string, unknown>;
  const modesRaw = (r.modes && typeof r.modes === 'object' ? r.modes : {}) as Record<string, unknown>;
  const modes: Record<string, Tally> = {};
  for (const name of Object.keys(modesRaw)) modes[name] = tallyOf(modesRaw[name]);
  return {
    ...tallyOf(r),
    member: typeof r.member === 'string' ? r.member : member,
    feature: typeof r.feature === 'string' ? r.feature : feature,
    lastPlayedAt: num(r.lastPlayedAt),
    vs: { partner: tallyOf(vs.partner), ai: tallyOf(vs.ai), solo: tallyOf(vs.solo) },
    modes,
  };
}

const RESULT_FIELD: Record<PlayResult, 'wins' | 'losses' | 'draws' | 'done'> = {
  win: 'wins',
  loss: 'losses',
  draw: 'draws',
  done: 'done',
};

function isBetter(score: number, current: number | null, best: 'high' | 'low'): boolean {
  if (current === null) return true;
  return best === 'low' ? score < current : score > current;
}

/** The stored name of a mode (safe as a field path segment). */
export function modeKey(mode: string): string {
  return fieldKey(mode.trim());
}

export interface RecordPlan {
  /** Atomic increments: [dotted field path, amount]. */
  incs: [string, number][];
  /** JSON merge patch for the non-additive fields (identity, lastPlayedAt, new bests). */
  patch: Record<string, unknown>;
  /** True when this play set a new overall best score. */
  newBest: boolean;
}

/** What to write for one play, given the member's current numbers. */
export function planRecord(current: StatsData, rec: PlayRecord, at: number): RecordPlan {
  const incs: [string, number][] = [];
  const patch: Record<string, unknown> = {
    member: current.member,
    feature: current.feature,
    lastPlayedAt: Math.max(current.lastPlayedAt, at),
  };
  const hasScore = typeof rec.score === 'number' && Number.isFinite(rec.score);
  const score = hasScore ? (rec.score as number) : 0;
  const best = rec.best ?? 'high';
  let newBest = false;

  const scopes: { path: string; tally: Tally; into: (p: Record<string, unknown>) => void }[] = [
    { path: '', tally: current, into: (p) => Object.assign(patch, p) },
  ];
  if (rec.vs) {
    const vs = rec.vs;
    scopes.push({
      path: `vs.${vs}.`,
      tally: current.vs[vs] ?? emptyTally(),
      into: (p) => {
        patch.vs = { [vs]: p };
      },
    });
  }
  if (rec.mode && rec.mode.trim()) {
    const mode = modeKey(rec.mode);
    scopes.push({
      path: `modes.${mode}.`,
      tally: current.modes[mode] ?? emptyTally(),
      into: (p) => {
        patch.modes = { [mode]: p };
      },
    });
  }

  for (const scope of scopes) {
    incs.push([`${scope.path}plays`, 1]);
    if (rec.result) incs.push([`${scope.path}${RESULT_FIELD[rec.result]}`, 1]);
    if (hasScore) {
      incs.push([`${scope.path}totalScore`, score]);
      incs.push([`${scope.path}scored`, 1]);
      if (isBetter(score, scope.tally.bestScore, best)) {
        scope.into({ bestScore: score });
        if (scope.path === '') newBest = true;
      }
    }
  }
  return { incs, patch, newBest };
}

function bump(tally: Tally, rec: PlayRecord): Tally {
  const next = { ...tally, plays: tally.plays + 1 };
  if (rec.result) next[RESULT_FIELD[rec.result]] += 1;
  if (typeof rec.score === 'number' && Number.isFinite(rec.score)) {
    next.totalScore += rec.score;
    next.scored += 1;
    if (isBetter(rec.score, tally.bestScore, rec.best ?? 'high')) next.bestScore = rec.score;
  }
  return next;
}

/** The numbers after one play — the same result the writes in planRecord produce. */
export function applyRecord(current: StatsData, rec: PlayRecord, at: number): StatsData {
  const next: StatsData = {
    ...current,
    ...bump(current, rec),
    lastPlayedAt: Math.max(current.lastPlayedAt, at),
    vs: { ...current.vs },
    modes: { ...current.modes },
  };
  if (rec.vs) next.vs[rec.vs] = bump(current.vs[rec.vs] ?? emptyTally(), rec);
  if (rec.mode && rec.mode.trim()) {
    const mode = modeKey(rec.mode);
    next.modes[mode] = bump(current.modes[mode] ?? emptyTally(), rec);
  }
  return next;
}

/**
 * Head-to-head from both partners' documents. Each phone records its own side of a game (my win is your loss),
 * so every figure exists twice; taking the larger of the two keeps the record right while one phone has not
 * recorded or synced yet.
 */
export function headToHead(mine: StatsData | null | undefined, theirs: StatsData | null | undefined): HeadToHead {
  const m = mine?.vs.partner ?? emptyTally();
  const t = theirs?.vs.partner ?? emptyTally();
  const me = Math.max(m.wins, t.losses);
  const partner = Math.max(t.wins, m.losses);
  const draws = Math.max(m.draws, t.draws);
  return { me, partner, draws, plays: me + partner + draws };
}

export interface RecentPlay {
  feature: string;
  /** Latest play by either partner. */
  lastPlayedAt: number;
  /** My latest play; null when I have not played it. */
  mine: number | null;
  /** My partner's latest play; null when they have not played it. */
  theirs: number | null;
  /** Plays by both partners added together. */
  plays: number;
}

/** Features either partner has played, most recent first — for a "jump back in" row. */
export function recentlyPlayed(
  docs: readonly Pick<StatsData, 'member' | 'feature' | 'lastPlayedAt' | 'plays'>[],
  meId: string,
  limit = 6,
): RecentPlay[] {
  const byFeature = new Map<string, RecentPlay>();
  for (const doc of docs) {
    if (!doc.feature || !(doc.lastPlayedAt > 0)) continue;
    const entry = byFeature.get(doc.feature) ?? { feature: doc.feature, lastPlayedAt: 0, mine: null, theirs: null, plays: 0 };
    entry.lastPlayedAt = Math.max(entry.lastPlayedAt, doc.lastPlayedAt);
    entry.plays += num(doc.plays);
    if (doc.member === meId) entry.mine = Math.max(entry.mine ?? 0, doc.lastPlayedAt);
    else entry.theirs = Math.max(entry.theirs ?? 0, doc.lastPlayedAt);
    byFeature.set(doc.feature, entry);
  }
  return [...byFeature.values()]
    .sort((a, b) => b.lastPlayedAt - a.lastPlayedAt || (a.feature < b.feature ? -1 : 1))
    .slice(0, Math.max(0, limit));
}
