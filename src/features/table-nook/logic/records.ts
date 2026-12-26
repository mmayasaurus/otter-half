// Who won what (spec 4.5 and 4.6). Counts exactly what core's headToHead counts, so the hub and every game's own lobby
// always agree. Pure; every fold is one pass over results sorted once.
import type { CatalogEntry, MemberId, ModuleId, ResultRecord } from '@/kits/table-core-kit';
import { FORM_DOTS_SHEET } from '../config';

export type Members = readonly [MemberId, MemberId];
export type FormMark = MemberId | 'draw';

/** Core's commit floor, fixed when the record was written. Everything that is earned needs it. */
export const isFullGame = (r: ResultRecord): boolean => r.rewarded;

export function winnerOf(r: ResultRecord): MemberId | 'tide' | 'draw' | 'together' {
  return r.outcome.kind === 'win' ? r.seats[r.outcome.winner] : r.outcome.kind;
}

export const starterOf = (r: ResultRecord): MemberId | 'tide' => r.seats[r.firstSeat];

/** Oldest first; two results of the same moment always come in the same order. */
export const inOrder = (results: readonly ResultRecord[]): ResultRecord[] =>
  [...results].sort((a, b) => a.finishedAt - b.finishedAt || (a.matchId < b.matchId ? -1 : a.matchId > b.matchId ? 1 : 0));

/** Every side is one of the couple or the Tide. */
const isOurs = (r: ResultRecord, members: Members): boolean => r.seats.every((s) => s === 'tide' || members.includes(s));

export function outcomeLine(r: ResultRecord, names: Record<MemberId, string>): string {
  const winner = winnerOf(r);
  const nameOf = (who: MemberId | 'tide'): string => (who === 'tide' ? 'The Tide' : (names[who] ?? 'Someone'));
  if (r.outcome.kind === 'together') return r.outcome.score === undefined ? 'Together' : `Together, ${r.outcome.score}`;
  if (r.outcome.kind === 'draw') return 'Drawn';
  if (r.mode === 'team') return winner === 'tide' ? 'The Tide took this one' : 'You two beat the Tide';
  const seat = r.outcome.winner;
  if (r.called) return `${nameOf(r.seats[seat === 0 ? 1 : 0])} called it`;
  if (!r.scores) return `${nameOf(winner)} took it`;
  return `${nameOf(winner)} took it, ${r.scores[seat]}–${r.scores[seat === 0 ? 1 : 0]}`;
}

export interface GameRecord {
  game: ModuleId;
  /** Partner matches without a Head Start. */
  played: number;
  wins: Record<MemberId, number>;
  draws: number;
  /** Newest first, at most 10. */
  form: FormMark[];
  byStarter: Record<MemberId, { played: number; starter: number; other: number; draws: number }>;
  headStart: { played: number; wins: Record<MemberId, number>; draws: number };
  team: { played: number; won: number };
  /** Partner matches that ended with one shared result. */
  together: number;
  lastAt: number | null;
}

const zeros = ([a, b]: Members): Record<MemberId, number> => ({ [a]: 0, [b]: 0 });

export function emptyRecord(game: ModuleId, members: Members): GameRecord {
  const starts = (): GameRecord['byStarter'][string] => ({ played: 0, starter: 0, other: 0, draws: 0 });
  return {
    game, played: 0, wins: zeros(members), draws: 0, form: [], byStarter: { [members[0]]: starts(), [members[1]]: starts() },
    headStart: { played: 0, wins: zeros(members), draws: 0 }, team: { played: 0, won: 0 }, together: 0, lastAt: null,
  };
}

/** One record per game that has a counted result. */
export function allRecords(results: readonly ResultRecord[], members: Members): Map<ModuleId, GameRecord> {
  const out = new Map<ModuleId, GameRecord>();
  const ordered = inOrder(results);
  for (let i = ordered.length - 1; i >= 0; i--) {
    const r = ordered[i]!;
    if (!isFullGame(r) || !isOurs(r, members)) continue;
    let g = out.get(r.game);
    if (!g) out.set(r.game, (g = emptyRecord(r.game, members)));
    g.lastAt ??= r.finishedAt;
    const winner = winnerOf(r);
    if (r.mode === 'team') {
      g.team.played += 1;
      if (r.outcome.kind === 'win' && winner !== 'tide') g.team.won += 1;
      continue;
    }
    if (winner === 'together') {
      g.together += 1;
      continue;
    }
    const side = r.headStart ? g.headStart : g;
    side.played += 1;
    if (winner === 'draw') side.draws += 1;
    else side.wins[winner] = (side.wins[winner] ?? 0) + 1;
    if (r.headStart) continue;
    if (g.form.length < FORM_DOTS_SHEET) g.form.push(winner);
    const starts = r.live ? undefined : g.byStarter[starterOf(r)]; // nobody starts a real-time game
    if (!starts) continue;
    starts.played += 1;
    if (winner === 'draw') starts.draws += 1;
    else if (winner === starterOf(r)) starts.starter += 1;
    else starts.other += 1;
  }
  return out;
}

export function gameRecord(results: readonly ResultRecord[], game: ModuleId, members: Members): GameRecord {
  return allRecords(results.filter((r) => r.game === game), members).get(game) ?? emptyRecord(game, members);
}

export interface Overall {
  played: number;
  wins: Record<MemberId, number>;
  draws: number;
  team: { played: number; won: number };
}

/** The sum over all games, also those this build no longer has. */
export function overallOf(records: Iterable<GameRecord>, members: Members): Overall {
  const out: Overall = { played: 0, wins: zeros(members), draws: 0, team: { played: 0, won: 0 } };
  for (const g of records) {
    out.played += g.played;
    out.draws += g.draws;
    for (const m of members) out.wins[m]! += g.wins[m] ?? 0;
    out.team.played += g.team.played;
    out.team.won += g.team.won;
  }
  return out;
}

export const overall = (results: readonly ResultRecord[], members: Members): Overall =>
  overallOf(allRecords(results, members).values(), members);

export const countedIn = (g: GameRecord): number => g.played + g.headStart.played + g.team.played + g.together;

/** Games on the shelf with at least one counted result: most played first, then catalog order. */
export function rowsOf(records: ReadonlyMap<ModuleId, GameRecord>, entries: readonly CatalogEntry[]): GameRecord[] {
  return entries
    .map((e, i) => ({ g: records.get(e.id), i }))
    .filter((x): x is { g: GameRecord; i: number } => x.g !== undefined && countedIn(x.g) > 0)
    .sort((a, b) => countedIn(b.g) - countedIn(a.g) || a.i - b.i)
    .map((x) => x.g);
}

export const recordRows = (results: readonly ResultRecord[], entries: readonly CatalogEntry[], members: Members): GameRecord[] =>
  rowsOf(allRecords(results, members), entries);
