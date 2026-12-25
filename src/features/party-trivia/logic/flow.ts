// What a session screen shows next, and which lobby row a session belongs to. Pure.
import { DAILY_OPEN_DAYS } from '../config';

export interface FlowInput { steps: number; mine: readonly number[]; revealedAll: boolean; hiddenForMe: readonly number[] }
export type View = { kind: 'question'; step: number } | { kind: 'waiting' } | { kind: 'result' };

/** Lowest question I have neither answered nor been excused from; then waiting; then the result. */
export function nextView({ steps, mine, revealedAll, hiddenForMe }: FlowInput): View {
  for (let step = 0; step < steps; step++) {
    if (!mine.includes(step) && !hiddenForMe.includes(step)) return { kind: 'question', step };
  }
  return revealedAll ? { kind: 'result' } : { kind: 'waiting' };
}

export interface LobbySession {
  id: string; mode: string; createdBy: string; createdAt: number;
  /** The daily's own day; absent for a Duel leg. */
  day?: string;
  mineDone: boolean; partnerDone: boolean; finished: boolean;
}

export type LobbyRow = { kind: 'pop' | 'theirs' | 'resume'; id: string; mode: string; day?: string; createdAt: number };

export interface LobbyBuckets {
  /** Results ready to look at, oldest first, then waiting for me, then my own unfinished ones. */
  rows: LobbyRow[];
  daily: 'new' | 'started' | 'mine-done' | 'both-done';
  /** My partner has already played today's six. */
  dailyPartnerDone: boolean;
  /** Duel legs of mine that are still floating or unfinished. */
  myLegs: string[];
  /** Past dailies only I finished: to be closed for me alone. */
  toFinalise: string[];
  /** Past dailies I created that nobody touched: to be withdrawn. */
  toWithdraw: string[];
}

export interface LobbyInput {
  me: string; today: string;
  sessions: readonly LobbySession[];
  /** Results whose reveal I have not looked at yet. */
  unseen: ReadonlySet<string>;
  /** Sessions where I have at least one answer stored on this device or beyond. */
  touched: ReadonlySet<string>;
  /** Whole days from a to b. */
  diff: (a: string, b: string) => number;
}

export function lobbyBuckets({ me, today, sessions, unseen, touched, diff }: LobbyInput): LobbyBuckets {
  const out: LobbyBuckets = { rows: [], daily: 'new', dailyPartnerDone: false, myLegs: [], toFinalise: [], toWithdraw: [] };
  const row = (kind: LobbyRow['kind'], s: LobbySession): LobbyRow =>
    ({ kind, id: s.id, mode: s.mode, ...(s.day ? { day: s.day } : {}), createdAt: s.createdAt });
  const pop: LobbyRow[] = [];
  const theirs: LobbyRow[] = [];
  const resume: LobbyRow[] = [];
  for (const s of [...sessions].sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1))) {
    const both = s.mineDone && s.partnerDone;
    const age = s.day ? diff(s.day, today) : 0;
    if (s.day === today) {
      out.dailyPartnerDone = s.partnerDone;
      out.daily = both ? 'both-done' : s.mineDone ? 'mine-done' : touched.has(s.id) ? 'started' : 'new';
    }
    if (both) {
      if (unseen.has(s.id)) pop.push(row('pop', s));
      continue;
    }
    if (s.finished) continue;
    if (s.day && age > DAILY_OPEN_DAYS) {
      if (s.mineDone) out.toFinalise.push(s.id);
      else if (s.createdBy === me && !s.partnerDone && !touched.has(s.id)) out.toWithdraw.push(s.id);
      continue;
    }
    if (s.mode === 'duel' && s.createdBy === me) out.myLegs.push(s.id);
    if (s.mineDone || s.day === today) continue;
    if (s.partnerDone) theirs.push(row('theirs', s));
    else if (touched.has(s.id) || (s.mode === 'duel' && s.createdBy === me)) resume.push(row('resume', s));
  }
  out.rows = [...pop, ...theirs, ...resume];
  return out;
}
