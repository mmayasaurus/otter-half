// What /s/:id shows next, and which lobby list a session belongs to (spec 4.5, 4.7). Pure.
import type { MemberId, PartySession } from '@/kits/party-play-kit';

export interface FlowInput {
  steps: number;
  reveal: 'per-step' | 'per-session';
  /** The session is live and the partner is in it right now. */
  live: boolean;
  mine: readonly number[];
  theirs: readonly number[];
  revealed: readonly number[];
  /** Reveals I have seen, plus revealed steps that somebody skipped. */
  watched: readonly number[];
  finished: boolean;
  /** Steps after which I chose "Keep going" instead of waiting. */
  keptGoing?: readonly number[];
}

export type View =
  | { kind: 'answer'; step: number }
  | { kind: 'reveal'; step: number }
  | { kind: 'waiting'; step?: number; canContinue: boolean }
  | { kind: 'summary' };

export function nextView(f: FlowInput): View {
  if (f.finished) return { kind: 'summary' };
  const all = Array.from({ length: f.steps }, (_, i) => i);
  const unsealed = all.find((i) => !f.mine.includes(i));
  const ready = all.find((i) => f.revealed.includes(i) && !f.watched.includes(i));
  const allRevealed = all.every((i) => f.revealed.includes(i));

  if (f.reveal === 'per-session') {
    if (unsealed !== undefined) return { kind: 'answer', step: unsealed };
    if (!allRevealed) return { kind: 'waiting', canContinue: false };
    return ready !== undefined ? { kind: 'reveal', step: ready } : { kind: 'summary' };
  }

  if (ready !== undefined && (unsealed === undefined || ready < unsealed)) return { kind: 'reveal', step: ready };
  // Both halves are in, but the server has not opened the pair for this phone yet: it pops any moment now.
  const popping = all.find((i) => f.mine.includes(i) && f.theirs.includes(i) && !f.revealed.includes(i) && !f.keptGoing?.includes(i));
  if (popping !== undefined && unsealed !== undefined && popping < unsealed) return { kind: 'waiting', step: popping, canContinue: true };
  if (unsealed !== undefined) {
    const last = unsealed - 1;
    const popSoon = f.live && last >= 0 && f.mine.includes(last) && !f.theirs.includes(last) && !f.keptGoing?.includes(last);
    return popSoon ? { kind: 'waiting', step: last, canContinue: true } : { kind: 'answer', step: unsealed };
  }
  return allRevealed ? { kind: 'summary' } : { kind: 'waiting', canContinue: false };
}

export function sameView(x: View, y: View): boolean {
  return x.kind === y.kind && ('step' in x ? x.step : undefined) === ('step' in y ? y.step : undefined);
}

export type Bucket = 'done' | 'toReveal' | 'forMe' | 'resume' | 'floating';

/**
 * `finishPlay` on one phone sets the session to "finished" for both, so "finished" alone never hides a reveal the
 * other partner has not seen yet.
 */
export function bucketOf(s: PartySession, me: MemberId, partner: MemberId | null, view: { finishedAt?: number } | undefined): Bucket {
  if (s.status === 'archived' || view?.finishedAt !== undefined) return 'done';
  const mine = s.sealed[me] ?? [];
  const theirs = partner ? s.sealed[partner] ?? [] : [];
  const seen = s.watched[me] ?? [];
  const all = s.steps.length;
  const unseen = s.revealedSteps.some((i) => !seen.includes(i));
  if (s.status === 'finished') return unseen ? 'toReveal' : 'done';
  if (unseen || s.revealedSteps.length === all) return 'toReveal';
  if (mine.length < all) return theirs.length > 0 ? 'forMe' : 'resume';
  return 'floating';
}
