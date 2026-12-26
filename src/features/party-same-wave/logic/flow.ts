// What /s/:id shows next, and which lobby list a session belongs to (spec 4.4, 4.6, 4.9). Pure.
import type { MemberId, PartySession } from '@/kits/party-play-kit';
import { has } from './types';
import type { Clues, Marks, Seat, ViewDoc } from './types';

const NONE: ReadonlySet<number> = new Set();

export interface BuoyFlowInput {
  lines: readonly { giver: Seat }[];
  mySeat: Seat;
  pace: 'async' | 'live';
  /** Sealed steps of each partner: 0 = clues, 1 = markers. */
  mine: readonly number[];
  theirs: readonly number[];
  revealed: readonly number[];
  /** Both clue sheets in one; defined once step 0 is open on this phone. */
  clues?: Clues;
  /** Both mark sheets in one; defined once step 1 is open on this phone. */
  marks?: Marks;
  /** Markers locked one by one in a live run; {} otherwise. */
  open: Marks;
  draft: { c: Clues; m: Marks };
  watched: readonly number[];
  /** "Skip ahead" was pressed since my last lock. */
  ahead: boolean;
  /** Lines whose card may no longer be shown: void for both. */
  resting?: ReadonlySet<number>;
}

export type BuoyView =
  | { kind: 'clue'; line: number; last: boolean }
  | { kind: 'cluesSealed' }
  | { kind: 'guess'; line: number; last: boolean }
  | { kind: 'watch'; line: number; canSkipAhead: boolean }
  | { kind: 'marksSealed' }
  /** Nothing left to write for this step: the screen seals the sheet by itself. */
  | { kind: 'autoSeal'; step: 0 | 1 }
  | { kind: 'reveal'; line: number }
  | { kind: 'summary' };

export const myGiverLines = (f: Pick<BuoyFlowInput, 'lines' | 'mySeat' | 'resting'>): number[] =>
  f.lines.map((_, i) => i).filter((i) => f.lines[i]!.giver === f.mySeat && !(f.resting ?? NONE).has(i));

/** Lines that can still score: they have a clue, and their card is not resting. */
export const playableLines = (f: Pick<BuoyFlowInput, 'lines' | 'clues' | 'resting'>): number[] =>
  f.lines.map((_, i) => i).filter((i) => typeof f.clues?.[i] === 'string' && !(f.resting ?? NONE).has(i));

export const myGuessLines = (f: Pick<BuoyFlowInput, 'lines' | 'mySeat' | 'clues' | 'resting'>): number[] =>
  playableLines(f).filter((i) => f.lines[i]!.giver !== f.mySeat);

/** The first line without a value, or the last one when each has one: then only the seal is left to do. */
const nextOpen = (lines: readonly number[], done: Record<string, unknown>): number =>
  lines.find((i) => !has(done, i)) ?? lines[lines.length - 1]!;

export function buoyView(f: BuoyFlowInput): BuoyView {
  if (!f.revealed.includes(0) || !f.clues) {
    if (f.mine.includes(0)) return { kind: 'cluesSealed' };
    const give = myGiverLines(f);
    if (give.length === 0) return { kind: 'autoSeal', step: 0 };
    const line = nextOpen(give, f.draft.c);
    return { kind: 'clue', line, last: line === give[give.length - 1] };
  }
  const marksOpen = f.revealed.includes(1) && f.marks !== undefined;
  const playable = playableLines(f);
  const guess = myGuessLines(f);
  const value = (i: number): number | null | undefined => (has(f.open, i) ? f.open[i] : marksOpen ? f.marks![i] ?? null : undefined);
  const ready = playable.find((i) => typeof value(i) === 'number' && !f.watched.includes(i));

  if (f.pace === 'async') {
    if (!f.mine.includes(1)) {
      if (guess.length === 0) return { kind: 'autoSeal', step: 1 };
      const line = nextOpen(guess, f.draft.m);
      return { kind: 'guess', line, last: line === guess[guess.length - 1] };
    }
    if (!marksOpen) return { kind: 'marksSealed' };
    return ready !== undefined ? { kind: 'reveal', line: ready } : { kind: 'summary' };
  }

  if (ready !== undefined) return { kind: 'reveal', line: ready };
  // Whoever has sealed the markers has nothing more to place, whatever the open lines say.
  const closed = (i: number): boolean => (f.lines[i]!.giver === f.mySeat ? f.theirs : f.mine).includes(1);
  const current = playable.find((i) => value(i) === undefined && !closed(i));
  if (current === undefined) {
    if (!f.mine.includes(1)) return { kind: 'autoSeal', step: 1 };
    return marksOpen ? { kind: 'summary' } : { kind: 'marksSealed' };
  }
  const rest = f.mine.includes(1) ? [] : guess.filter((i) => value(i) === undefined);
  const toGuess = (line: number): BuoyView => ({ kind: 'guess', line, last: rest.length === 1 });
  if (f.lines[current]!.giver !== f.mySeat) return toGuess(current);
  if (f.ahead && rest[0] !== undefined) return toGuess(rest[0]);
  return { kind: 'watch', line: current, canSkipAhead: rest.length > 0 };
}

/** The views that follow the documents by themselves. Everything else waits for a tap. */
export const isPassive = (v: BuoyView | EchoView): boolean =>
  v.kind === 'watch' || v.kind === 'cluesSealed' || v.kind === 'marksSealed' || v.kind === 'autoSeal' || v.kind === 'waiting';

export function sameView(a: BuoyView | EchoView, b: BuoyView | EchoView): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

// ---- Echo

export interface EchoFlowInput {
  steps: number;
  reveal: 'per-step' | 'per-session';
  /** The round is live and the partner is in it right now. */
  live: boolean;
  /** Steps I have sealed, drafts of an async round included, and steps that rest. */
  mine: readonly number[];
  theirs: readonly number[];
  revealed: readonly number[];
  /** Reveals I have seen, plus revealed steps that somebody skipped or that rest: those have nothing to show. */
  watched: readonly number[];
  /** Steps after which I chose "Keep going". */
  keptGoing?: readonly number[];
}

export type EchoView =
  | { kind: 'answer'; step: number }
  | { kind: 'waiting'; step?: number; canContinue: boolean }
  | { kind: 'reveal'; step: number }
  | { kind: 'summary' };

export function echoView(f: EchoFlowInput): EchoView {
  const all = Array.from({ length: f.steps }, (_, i) => i);
  const unsealed = all.find((i) => !f.mine.includes(i));
  const ready = all.find((i) => f.revealed.includes(i) && !f.watched.includes(i));
  const open = all.every((i) => f.revealed.includes(i));

  if (f.reveal === 'per-session') {
    if (unsealed !== undefined) return { kind: 'answer', step: unsealed };
    if (!open) return { kind: 'waiting', canContinue: false };
    return ready !== undefined ? { kind: 'reveal', step: ready } : { kind: 'summary' };
  }
  if (ready !== undefined && (unsealed === undefined || ready < unsealed)) return { kind: 'reveal', step: ready };
  if (unsealed !== undefined) {
    const last = unsealed - 1;
    const waits = last >= 0 && f.mine.includes(last) && !f.revealed.includes(last) && !f.keptGoing?.includes(last)
      && (f.theirs.includes(last) || f.live);
    return waits ? { kind: 'waiting', step: last, canContinue: true } : { kind: 'answer', step: unsealed };
  }
  return open ? { kind: 'summary' } : { kind: 'waiting', canContinue: false };
}

// ---- the lobby

export type Bucket = 'done' | 'toReveal' | 'forMe' | 'resume' | 'floating';

/**
 * `finishPlay` on one phone marks the session finished for both, so "finished" alone never hides a reveal the other
 * partner has not been through yet: only my own `finishedAt` does.
 */
export function bucketOf(s: PartySession, me: MemberId, partner: MemberId | null, view: ViewDoc | undefined, open?: Marks): Bucket {
  if (s.status === 'archived' || view?.finishedAt !== undefined) return 'done';
  const mine = s.sealed[me] ?? [];
  const theirs = partner ? s.sealed[partner] ?? [] : [];
  const all = s.steps.length;
  const seen = view?.watched ?? [];
  if (s.revealedSteps.length === all) return 'toReveal';
  if (s.status === 'finished') return 'done';
  if (s.mode === 'buoy') {
    if (Object.entries(open ?? {}).some(([line, pos]) => typeof pos === 'number' && !seen.includes(Number(line)))) return 'toReveal';
    if (!mine.includes(0)) return theirs.includes(0) ? 'forMe' : 'resume';
    return s.revealedSteps.includes(0) && !mine.includes(1) ? 'forMe' : 'floating';
  }
  if (s.revealedSteps.some((i) => !seen.includes(i))) return 'toReveal';
  if (mine.length < all) return theirs.length > 0 ? 'forMe' : 'resume';
  return 'floating';
}
