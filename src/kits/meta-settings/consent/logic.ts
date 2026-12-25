// Mutual (two-key) switches: the pure rules (spec 4.3).
export const LET_THEM_KNOW_GAP_MS = 30 * 24 * 60 * 60 * 1000;

/** The whole rule. A switch is open only when both keys are on and the Raft is a paired, together Raft. */
export function computeActive(i: { mine: boolean; theirs: boolean; paired: boolean; together: boolean }): boolean {
  return i.mine && i.theirs && i.paired && i.together;
}

export interface LetThemKnowInput {
  mine: boolean;
  active: boolean;
  partnerExists: boolean;
  /** When my key was last turned on (identifies the on-period); 0 when unknown. */
  onAt: number;
  /** My last "let them know" for this switch, if any. */
  notice?: { at: number; forOnAt: number } | null;
  nowMs: number;
}

/** A notice has already gone out for the current on-period of my key. */
export function sentThisOnPeriod(i: Pick<LetThemKnowInput, 'onAt' | 'notice'>): boolean {
  return i.notice != null && i.notice.forOnAt === i.onAt;
}

/**
 * Offered only while my key is on and the switch is closed; at most one per on-period of my key and at most one
 * per switch per member every 30 days.
 */
export function canLetThemKnow(i: LetThemKnowInput): boolean {
  if (!i.mine || i.active || !i.partnerExists) return false;
  if (sentThisOnPeriod(i)) return false;
  return i.notice == null || i.nowMs - i.notice.at >= LET_THEM_KNOW_GAP_MS;
}

export type RowState = 'solo' | 'off' | 'waiting' | 'open';

/** Which of the four row lines to show. Never depends on the partner's key except through `active`. */
export function rowState(i: { mine: boolean; active: boolean; partnerExists: boolean }): RowState {
  if (i.active) return 'open';
  if (!i.partnerExists) return 'solo';
  return i.mine ? 'waiting' : 'off';
}
