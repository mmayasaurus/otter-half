// Checklist 17: nothing a feature can read tells one of us that the other has not done something today. The lists
// below are the only keys these views may have; adding one is a decision, and this file is where it gets made.
import { expect, it } from 'vitest';
import type { CoveTotals, LowTideView, PearlHalfView, RaftUpView, TidePoolView, TidesView, TodayRow, WarmthView } from './types';

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const ok = <T extends true>(value: T): T => value;

it('keeps every view to its allowed keys', () => {
  ok<Same<keyof TidesView, 'mine' | 'together' | 'todayMine'>>(true);
  ok<Same<keyof CoveTotals, 'tidesTogether' | 'pearlsFromHalves' | 'nightsRafted'>>(true);
  ok<Same<keyof PearlHalfView, 'waiting' | 'fresh'>>(true);
  ok<Same<keyof WarmthView, 'now' | 'bank' | 'gentleDay' | 'gainedToday'>>(true);
  ok<Same<keyof TidePoolView, 'week' | 'level' | 'tiers' | 'reached' | 'carried' | 'sparkle' | 'split'>>(true);
  ok<Same<keyof LowTideView, 'on' | 'until' | 'visibleToPartner' | 'wish'>>(true);
  ok<Same<keyof RaftUpView, 'state' | 'mine' | 'bothHoldingNow' | 'night' | 'inWindow'>>(true);
  ok<Same<keyof TodayRow, 'item' | 'done' | 'target' | 'lane' | 'due' | 'partnerDone' | 'doneBy' | 'awaitingMyPaw'>>(true);
  // "Done" can only ever be said, never "not done".
  ok<Same<NonNullable<TodayRow['partnerDone']>, true>>(true);
  expect(true).toBe(true);
});
