// What one phone shows right now, derived from the documents and nothing else (spec 4.4). Pure.
import { depthForSlot, slotKind, tideOfferSlot } from './arc';
import { AHEAD_MAX, isDrifted } from './plan';
import type { MemberId, Plan, SeenEntry } from './plan';

export interface ViewInput {
  plan: Plan;
  me: MemberId;
  havePick: boolean;
  /** steps each side has sealed, from the play kit session */
  sealedMine: readonly number[];
  sealedTheirs: readonly number[];
  /** entries by slot; undefined while not sealed or still locked */
  mine: Readonly<Record<number, SeenEntry>>;
  theirs: Readonly<Record<number, SeenEntry>>;
  online: boolean;
}

export type WaitReason = 'needs-pick' | 'ahead' | 'all-sealed' | 'offline-deal' | 'opening';

export type View =
  | { v: 'pick' }
  | { v: 'reveal'; slot: number }
  | { v: 'drifted'; slot: number }
  | { v: 'interlude'; slot: number }
  | { v: 'answer'; slot: number }
  | { v: 'dealing'; slot: number }
  | { v: 'waiting'; why: WaitReason }
  | { v: 'summary' }
  /** Nothing to show for this one: do it and look again. */
  | { v: 'effect'; do: 'mark-seen' | 'seal-null'; slot: number };

/** Cards I have sealed that my partner has not. */
export function aheadCount(mine: readonly number[], theirs: readonly number[]): number {
  return mine.filter((i) => !theirs.includes(i)).length;
}

const steps = (plan: Plan): number[] => Array.from({ length: plan.length }, (_, i) => i);

export function viewOf(x: ViewInput): View {
  const { plan, me } = x;
  if (!x.havePick) return { v: 'pick' };

  const seen = plan.seen?.[me] ?? {};
  let opening = false;
  for (const i of steps(plan)) {
    if (!x.sealedMine.includes(i) || !x.sealedTheirs.includes(i) || seen[i]) continue;
    const mine = x.mine[i];
    const theirs = x.theirs[i];
    if (mine === null) return { v: 'effect', do: 'mark-seen', slot: i };
    if (theirs === undefined && !plan.slots[i]?.drifted) {
      // Both are in, but the server has not opened the pair for this phone yet. Offline that can take a while,
      // so carry on with the next card; online the bubble shimmers for a moment.
      if (x.online) return { v: 'reveal', slot: i };
      opening = true;
      continue;
    }
    return { v: isDrifted(plan, i, mine, theirs) ? 'drifted' : 'reveal', slot: i };
  }

  const j = steps(plan).find((i) => !x.sealedMine.includes(i));
  if (j === undefined) {
    if (opening) return { v: 'waiting', why: 'opening' };
    return steps(plan).every((i) => seen[i]) ? { v: 'summary' } : { v: 'waiting', why: 'all-sealed' };
  }
  if (isDrifted(plan, j, undefined, undefined)) return { v: 'effect', do: 'seal-null', slot: j };
  // Once someone surfaces, the closing card is all that is left; the limit has done its job.
  if (!plan.surfaceNow && aheadCount(x.sealedMine, x.sealedTheirs) >= AHEAD_MAX) return { v: 'waiting', why: 'ahead' };
  const slot = plan.slots[j];
  if (!slot) {
    if (depthForSlot(plan, j) === 'needs-cap') return { v: 'waiting', why: 'needs-pick' };
    return x.online ? { v: 'dealing', slot: j } : { v: 'waiting', why: 'offline-deal' };
  }
  if (slot.inter && !slot.inter.done?.[me]) return { v: 'interlude', slot: j };
  return { v: 'answer', slot: j };
}

/** Can I still do something in this dive besides wait? For the line under "your bubbles are sealed" on Home. */
export function canGoOn(view: View): boolean {
  return view.v !== 'waiting' && view.v !== 'summary';
}

/** The slot where the "go deeper" row belongs. Stays put after the limit rose. */
export function offerSlotOf(plan: Plan): number | null {
  if (plan.arc === 'connect' || plan.cap === null) return null;
  const cap = plan.tide === 'deeper' ? plan.cap - 1 : plan.cap;
  return tideOfferSlot(plan.length, cap as 2 | 3 | 4);
}

/** Is the choice still open on this slot's screen? */
export function tideOpen(plan: Plan, slot: number): boolean {
  if (plan.tide || plan.surfaceNow || offerSlotOf(plan) !== slot) return false;
  return steps(plan).some((i) => i > slot && slotKind(plan.length, i) === 'prompt' && !plan.slots[i]);
}

/** The one line both phones read once the offer is settled. */
export function tideResult(plan: Plan): string | null {
  if (plan.tide === 'deeper') return 'Going a little deeper.';
  if (plan.tide === 'stay') return plan.cap === 3 ? 'Staying at a Swim tonight.' : 'Staying in the Wade tonight.';
  return null;
}
