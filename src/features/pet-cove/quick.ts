// The Voyage quick-action chip as a pure function (spec 3.4). First match wins.
import type { Whereabouts } from '@/kits/pet-cove-kit';
import { S, countdownText } from './strings';
import { PADDLE_MS } from './types';
import type { FirstRun } from './types';

export type VoyageChipKind =
  | 'first-out' | 'first-back' | 'out' | 'back' | 'resting' | 'asleep' | 'lee' | 'send' | 'warming';

export interface VoyageChip {
  kind: VoyageChipKind;
  label: string;
  tone: 'plain' | 'accent' | 'primary';
  /** Where a tap goes: nowhere (it only pulses), the return card, pet-voyages, what a voyage brought
   *  home, or my otter sheet. */
  tap: 'none' | 'back' | 'voyages' | 'homecoming' | 'me';
}

export interface VoyageChipInput {
  firstRun: FirstRun | undefined;
  where: Whereabouts;
  /** a real voyage has brought something home that I have not looked at */
  returned: boolean;
  nowMs: number;
  warmthNow: number;
  otterName: string;
  voyagesInstalled: boolean;
}

/** Is the First Paddle out, back and unopened, or not in play? Driven by my private doc, never by whereabouts. */
export function paddlePhase(firstRun: FirstRun | undefined, nowMs: number): 'out' | 'back' | 'none' {
  const p = firstRun?.paddle;
  if (!firstRun || !p || p.openedAt) return 'none';
  if (firstRun.state === 'paddling') return p.backAt > nowMs ? 'out' : 'back';
  if (firstRun.state === 'returned') return 'back';
  return 'none';
}

export function voyageChip(i: VoyageChipInput): VoyageChip | null {
  const phase = paddlePhase(i.firstRun, i.nowMs);
  if (phase === 'out') {
    // The clock on screen can be a few seconds behind the launch: five minutes never read as six.
    const min = Math.min(PADDLE_MS / 60_000, Math.max(1, Math.ceil(((i.firstRun?.paddle?.backAt ?? i.nowMs) - i.nowMs) / 60_000)));
    return { kind: 'first-out', label: S.vcFirstOut(min), tone: 'plain', tap: 'none' };
  }
  if (phase === 'back') return { kind: 'first-back', label: S.vcBack, tone: 'accent', tap: 'back' };
  if (!i.voyagesInstalled) return null; // only the two First Paddle rows exist without pet-voyages
  if (i.where.state === 'voyage' && i.where.until > i.nowMs) {
    return { kind: 'out', label: S.vcOut(countdownText(i.where.until - i.nowMs)), tone: 'plain', tap: 'voyages' };
  }
  if (i.returned) return { kind: 'back', label: S.vcBack, tone: 'accent', tap: 'homecoming' };
  if (i.where.state === 'resting') return { kind: 'resting', label: S.vcResting, tone: 'plain', tap: 'me' };
  if (i.where.state === 'asleep') return { kind: 'asleep', label: S.vcAsleep, tone: 'plain', tap: 'me' };
  if (i.where.state === 'sheltering') return { kind: 'lee', label: S.vcLee, tone: 'plain', tap: 'me' };
  if (i.warmthNow >= 10) return { kind: 'send', label: S.vcSend(i.otterName), tone: 'primary', tap: 'voyages' };
  return { kind: 'warming', label: S.vcWarmth(Math.max(0, Math.floor(i.warmthNow))), tone: 'plain', tap: 'voyages' };
}
