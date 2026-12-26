// Results as pure maths (spec 4.18 and 4.19): the record, who is paid what, the feed line, head-to-head.
import { catalogEntry, knownEntry } from './catalog';
import { LEDGER, feedCopy } from './copy';
import { floorMet } from './machine';
import type { CatalogEntry, HeadToHead, MemberId, ModuleId, Outcome, ResultRecord, Seat, TableMatchDoc } from './types';

/** The permanent record of a finished match. */
export function buildResult(
  matchId: string,
  doc: TableMatchDoc,
  outcome: Outcome,
  pay: Pick<CatalogEntry, 'weight'>,
  earlier: readonly ResultRecord[],
): ResultRecord {
  const t = doc.table;
  const rewarded = floorMet(doc);
  const passport =
    rewarded && t.mode === 'partner' && !earlier.some((r) => r.game === doc.game && r.mode === 'partner' && r.rewarded && r.matchId !== matchId);
  return {
    matchId, game: doc.game, mode: t.mode, finishedAt: doc.finishedAt ?? doc.updatedAt, outcome, seats: [doc.players[0], doc.players[1]],
    firstSeat: t.firstSeat,
    ...(t.scores ? { scores: t.scores } : {}),
    commits: Object.values(t.liveBy).reduce((sum, n) => sum + n, 0),
    ...(t.presetId ? { presetId: t.presetId } : {}),
    ...(t.rulesName ? { rulesName: t.rulesName } : {}),
    ...(t.headStart ? { headStart: t.headStart } : {}),
    feats: [],
    tags: t.tags ?? {},
    rewarded,
    weight: pay.weight,
    ...(t.stake ? { stake: t.stake } : {}),
    ...(t.seriesId ? { seriesId: t.seriesId } : {}),
    ...(outcome.kind !== 'together' && outcome.reason === 'called' ? { called: true } : {}),
    ...(passport ? { passport: true } : {}),
    ...(t.botLevel ? { botLevel: t.botLevel } : {}),
  };
}

export interface Payout {
  feature: ModuleId;
  reason: string;
  key: string;
  shells?: number;
  pearls?: number;
  xp: number;
  uncapped?: boolean;
}

/** Did the couple win a team match? Seat 'tide' is the other side. */
function teamWon(r: ResultRecord): boolean {
  return r.outcome.kind === 'win' && r.seats[r.outcome.winner] !== 'tide';
}

/** Every grant `me`'s phone asks for. The couple grants carry shared keys, so the second phone's are no-ops. */
export function payoutFor(r: ResultRecord, me: MemberId): Payout[] {
  const out: Payout[] = [];
  if (!r.rewarded) return out;
  const w = r.weight;
  const base = { feature: r.game };
  // UTC for both: with each phone's own day, partners in two time zones would ask for one Pearl under two keys
  const utcDay = new Date(r.finishedAt).toISOString().slice(0, 10);
  const mine = (shells: number, reason: string): void => {
    out.push({ ...base, reason, key: `table:${r.matchId}:shells:${me}`, shells, xp: 0 });
  };
  const ours = (xp: number, reason: string): void => {
    out.push({ ...base, reason, key: `table:${r.matchId}:bond`, xp });
  };
  if (r.mode === 'team') {
    const won = teamWon(r);
    const reason = won ? LEDGER.tide : LEDGER.together;
    mine((won ? 4 : 2) * w, reason);
    ours((won ? 8 : 4) * w, reason);
    if (won) out.push({ ...base, reason, key: `table:team-pearl:${utcDay}`, pearls: 1, xp: 0 });
  } else if (r.outcome.kind === 'together') {
    const hit = r.outcome.tier >= 1;
    mine(hit ? 4 : 2, LEDGER.together);
    ours(hit ? 10 : 4, LEDGER.together);
    if (r.outcome.tier === 3) out.push({ ...base, reason: LEDGER.together, key: `table:duet-pearl:${utcDay}`, pearls: 1, xp: 0 });
  } else {
    mine(4 * w, LEDGER.finished);
    ours(5 * w, LEDGER.finished);
  }
  if (r.passport) {
    out.push({ ...base, reason: LEDGER.passport, key: `table:passport:${r.game}:${me}`, shells: 10, xp: 0, uncapped: true });
    out.push({ ...base, reason: LEDGER.passport, key: `table:passport:${r.game}`, pearls: 1, xp: 20, uncapped: true });
  }
  return out;
}

export interface StatLine {
  feature: string;
  result: 'win' | 'loss' | 'draw' | 'done';
  vs?: 'partner' | 'ai';
  score?: number;
  mode: string;
  key: string;
}

/** The plays `me`'s phone records for its own member. */
export function statsFor(r: ResultRecord, me: MemberId): StatLine[] {
  if (!r.rewarded) return [];
  const out: StatLine[] = [];
  const seat = r.seats.indexOf(me) as Seat | -1;
  const key = `table:${r.matchId}`;
  // the platform keeps one best per feature, and higher wins there: a game where low is good reports none
  const low = knownEntry(r.game)?.best === 'low';
  if (r.mode === 'team') {
    out.push({ feature: r.game, result: 'done', vs: 'partner', mode: teamWon(r) ? 'team-win' : 'team-loss', key });
  } else if (seat !== -1) {
    const score = r.scores?.[seat];
    const part = score === undefined || low ? {} : { score };
    if (r.outcome.kind === 'together') {
      const own = r.outcome.score ?? score;
      out.push({ feature: r.game, result: 'done', vs: 'partner', mode: 'duet', key, ...(own === undefined || low ? {} : { score: own }) });
    } else {
      const result = r.outcome.kind === 'draw' ? 'draw' : r.outcome.winner === seat ? 'win' : 'loss';
      const mode = r.live ? 'live' : `${seat === r.firstSeat ? 'first' : 'second'}${r.headStart ? '-hs' : ''}`;
      out.push({ feature: r.game, result, vs: 'partner', mode, key, ...part });
    }
  }
  const own = 'table-core-kit';
  out.push({ feature: own, result: 'done', mode: 'finished', key: `${key}:finished` });
  if (r.mode === 'team' && teamWon(r)) out.push({ feature: own, result: 'done', mode: 'team-win', key: `${key}:team-win` });
  if (r.passport) out.push({ feature: own, result: 'done', mode: 'passport', key: `table:passport:${r.game}` });
  return out;
}

export interface FeedLine {
  key: string;
  text: string;
}

/** The feed lines of a match, each with the key that keeps it to one. */
export function feedLines(r: ResultRecord, nameOf: (member: MemberId) => string): FeedLine[] {
  if (!r.rewarded || r.called) return [];
  const title = catalogEntry(r.game).title;
  const lines: FeedLine[] = [];
  let text: string | null;
  if (r.mode === 'team') text = teamWon(r) && r.botLevel === 'surge' ? feedCopy.tide(title) : null;
  else if (r.outcome.kind === 'together') text = feedCopy.duet(title, r.outcome.score);
  else if (r.outcome.kind === 'draw') text = feedCopy.draw(title);
  else {
    const seat = r.outcome.winner;
    // the winner's score comes first, next to their name
    const scores: [number, number] | undefined = r.scores && (seat === 0 ? r.scores : [r.scores[1], r.scores[0]]);
    text = feedCopy.win(title, nameOf(r.seats[seat]), scores);
  }
  if (text !== null) lines.push({ key: `table:${r.matchId}:result`, text: feedCopy.withFeat(text, r.featLines?.[0]) });
  if (r.passport) lines.push({ key: `table:passport:${r.game}`, text: feedCopy.passport(title) });
  return lines;
}

/**
 * A member's best score with exactly one preset: the lowest where the row says so. Looks at versus results that counted,
 * were played out and had no head start. Null when there is none, or no preset to compare within.
 */
export function personalBest(results: readonly ResultRecord[], o: { game: ModuleId; member: MemberId; presetId?: string }): number | null {
  if (o.presetId === undefined) return null;
  const low = knownEntry(o.game)?.best === 'low';
  let best: number | null = null;
  for (const r of results) {
    if (r.game !== o.game || r.presetId !== o.presetId || !r.rewarded || r.called || r.headStart || r.mode !== 'partner' || r.outcome.kind === 'together') continue;
    const seat = r.seats.indexOf(o.member) as Seat | -1;
    const score = seat === -1 ? undefined : r.scores?.[seat];
    if (score !== undefined && (best === null || (low ? score < best : score > best))) best = score;
  }
  return best;
}

const FORM_MAX = 10;
const LOPSIDED_OF = 6;
const LOPSIDED_WINS = 5;

/** Cumulative head-to-head of the counted partner matches in a list. Never a streak. */
export function headToHead(results: readonly ResultRecord[], members?: [MemberId, MemberId]): HeadToHead {
  const counted = results
    .filter((r) => r.mode === 'partner' && r.rewarded && r.outcome.kind !== 'together')
    .sort((a, b) => b.finishedAt - a.finishedAt || (a.matchId < b.matchId ? 1 : -1));
  const ids = members ?? (counted[0]?.seats as [MemberId, MemberId] | undefined) ?? [];
  const zero = (): Record<MemberId, number> => Object.fromEntries(ids.map((id) => [id, 0]));
  const out: HeadToHead = {
    played: 0, wins: zero(), draws: 0, form: [], byFirstSeat: [0, 0], headStart: { played: 0, wins: zero(), draws: 0 },
  };
  const decided: MemberId[] = [];
  for (const r of counted) {
    const winner = r.outcome.kind === 'win' ? r.seats[r.outcome.winner] : null;
    const side = r.headStart ? out.headStart : out;
    side.played += 1;
    if (winner === null) side.draws += 1;
    else side.wins[winner] = (side.wins[winner] ?? 0) + 1;
    if (r.headStart) continue;
    if (out.form.length < FORM_MAX) out.form.push(winner ?? 'draw');
    if (winner !== null && r.outcome.kind === 'win') {
      if (!r.live) out.byFirstSeat[r.outcome.winner === r.firstSeat ? 0 : 1] += 1;
      decided.push(winner);
    }
  }
  const recent = decided.slice(0, LOPSIDED_OF);
  if (recent.length === LOPSIDED_OF) {
    const ahead = [...new Set(recent)].find((id) => recent.filter((x) => x === id).length >= LOPSIDED_WINS);
    if (ahead) out.lopsided = ahead;
  }
  return out;
}
