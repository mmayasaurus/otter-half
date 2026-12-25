// Dibs (spec 4.9): "I've got this". The only compare-and-set in the module, with an optimistic offline fallback.
import type { Dibs, MemberId } from '../types';

/** A claim is held while it exists and has not passed its `until` (packing claims have none). */
export function isHeld(dibs: Dibs | null | undefined, now: number): dibs is Dibs {
  return !!dibs && typeof dibs.by === 'string' && (dibs.until == null || now < dibs.until);
}

export const holderOf = (dibs: Dibs | null | undefined, now: number): MemberId | null => (isHeld(dibs, now) ? dibs.by : null);

function dayIn(ts: number, zone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(ts));
  const get = (t: string): string => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/**
 * Epoch ms of the claimer's next local midnight, computed in the claimer's own zone so the claim lapses
 * correctly for a partner elsewhere. Found by bisection on the local date, so daylight-saving days are right.
 */
export function nextLocalMidnight(now: number, zone: string): number {
  const today = dayIn(now, zone);
  let lo = now;
  let hi = now + 36 * 3_600_000;
  while (dayIn(hi, zone) === today) hi += 12 * 3_600_000;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (dayIn(mid, zone) === today) lo = mid;
    else hi = mid;
  }
  return hi;
}

export type ClaimResult = 'claimed' | 'optimistic' | 'taken';

export interface ClaimDeps {
  /** current cached doc: rev, pending and its dibs */
  read(): { rev: number; pending: boolean; dibs: Dibs | null | undefined } | undefined;
  /** compare-and-set write; rejects with an error named ConflictError or OfflineError */
  casMerge(patch: { dibs: Dibs }, ifRev: number): Promise<unknown>;
  /** plain optimistic merge */
  merge(patch: { dibs: Dibs }): Promise<unknown>;
  flush(): Promise<void>;
  now(): number;
  /** resolves after ms (injected so tests do not wait) */
  wait(ms: number): Promise<void>;
}

const FLUSH_TIMEOUT_MS = 3000;
const MAX_RETRIES = 3;

/**
 * The claim loop:
 *  1. unconfirmed doc → flush first (give up after 3 s and claim optimistically);
 *  2. compare-and-set the claim on the doc's revision;
 *  3. conflict → re-read; the partner holds it → 'taken'; otherwise retry (≤ 3);
 *  4. offline → plain optimistic merge ('optimistic'), reconciled later by the caller.
 */
export async function claimDibs(me: MemberId, until: number | null, deps: ClaimDeps): Promise<ClaimResult> {
  const claim = (): { dibs: Dibs } => ({ dibs: { by: me, at: deps.now(), until } });
  const optimistic = async (): Promise<ClaimResult> => {
    await deps.merge(claim());
    return 'optimistic';
  };
  let doc = deps.read();
  if (!doc) return 'taken';
  if (doc.pending || doc.rev === 0) {
    const flushed = await Promise.race([deps.flush().then(() => true, () => false), deps.wait(FLUSH_TIMEOUT_MS).then(() => false)]);
    if (!flushed) return optimistic();
    doc = deps.read();
    if (!doc) return 'taken';
  }
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const held = holderOf(doc.dibs, deps.now());
    if (held && held !== me) return 'taken';
    try {
      await deps.casMerge(claim(), doc.rev);
      return 'claimed';
    } catch (err) {
      const name = (err as { name?: string } | null)?.name;
      if (name === 'OfflineError') return optimistic();
      if (name !== 'ConflictError') throw err;
      doc = deps.read();
      if (!doc) return 'taken';
    }
  }
  const held = holderOf(doc.dibs, deps.now());
  return held && held !== me ? 'taken' : optimistic();
}
