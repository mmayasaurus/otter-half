// What /s/:id shows next, and which lobby list a session belongs to (spec 4.5, 4.7). Pure.
import type { MemberId, PartySession } from '@/kits/party-play-kit';
import type { ViewDoc } from './types';

export interface FlowInput {
  steps: number;
  reveal: 'per-step' | 'per-session';
  /** The session is live and the partner is in it right now. */
  live: boolean;
  /** Every step I have sealed, from `useSealedAll`: in a per-session round the session itself says nothing until the end. */
  mine: readonly number[];
  theirs: readonly number[];
  revealed: readonly number[];
  /** Reveals I have seen, plus revealed steps with nothing to show (somebody skipped, or the card is resting). */
  watched: readonly number[];
  /** Steps after which I chose "Keep going" instead of waiting. */
  kept: readonly number[];
  /** I have been through the finish of this session before. */
  finished?: boolean;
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
  if (unsealed === undefined) return allRevealed ? { kind: 'summary' } : { kind: 'waiting', canContinue: false };
  // Both halves are in, but the server has not opened the pair for this phone yet: it pops any moment now.
  const popping = all.find((i) => i < unsealed && f.theirs.includes(i) && !f.revealed.includes(i) && !f.kept.includes(i));
  if (popping !== undefined) return { kind: 'waiting', step: popping, canContinue: true };
  const last = unsealed - 1;
  const popSoon = f.live && last >= 0 && !f.theirs.includes(last) && !f.kept.includes(last);
  return popSoon ? { kind: 'waiting', step: last, canContinue: true } : { kind: 'answer', step: unsealed };
}

export function sameView(x: View, y: View): boolean {
  return x.kind === y.kind && ('step' in x ? x.step : undefined) === ('step' in y ? y.step : undefined);
}

export type Bucket = 'done' | 'toReveal' | 'forMe' | 'resume' | 'floating';

/**
 * `finishPlay` on one phone marks the session finished for both, so that alone never hides a reveal I have not seen.
 * What I have seen is play-kit's list here: the last reveal goes on it only once I have reached the summary.
 */
export function bucketOf(s: PartySession, me: MemberId, partner: MemberId | null, view: ViewDoc | undefined): Bucket {
  if (s.status === 'archived' || view?.finishedAt !== undefined) return 'done';
  const mine = s.sealed[me] ?? [];
  const theirs = partner ? s.sealed[partner] ?? [] : [];
  const seen = s.watched[me] ?? [];
  const unseen = s.revealedSteps.some((i) => !seen.includes(i));
  if (s.status === 'finished') return unseen ? 'toReveal' : 'done';
  // Everything seen but the summary never reached still counts as something to open.
  if (unseen || s.revealedSteps.length === s.steps.length) return 'toReveal';
  if (mine.length < s.steps.length) return theirs.length > 0 ? 'forMe' : 'resume';
  return 'floating';
}
