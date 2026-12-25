// The reconciler (spec 4.14): finishes whatever a closed app or a lost connection left undone. Idempotent.
import { setGrowth } from '@/kits/pet-otter-kit';
import { day } from '@/core/services';
import { COVE } from './constants';
import { addDays, prevWeek, weekOf } from './logic/dates';
import { settleNight } from './nights';
import { settlePearl } from './pearl';
import { mirrorPearlMode } from './pearlMode';
import { payTiers, sealWeek } from './pool';
import { closeLowTide } from './rest';
import { crewOrNull, ensureCove, knownTideDays, marks, nights, noNetwork, report } from './store';
import { tideDaysOf } from './tides';

let running: Promise<void> | null = null;
let again = false;

async function pass(): Promise<void> {
  await ensureCove();
  const c = crewOrNull();
  if (!c) return;
  const me = c.me.id;
  const today = day.today();
  const steps: [string, () => Promise<unknown>][] = [
    ['closing Low Tide', () => closeLowTide(today)],
    ['growth', async () => {
      const computed = tideDaysOf(me);
      const known = knownTideDays();
      if (known !== undefined && computed > known) await setGrowth(me, computed);
    }],
  ];
  if (!noNetwork()) {
    const from = addDays(today, -COVE.settleLookbackDays);
    const owed = marks().filter((m) => m.by === me && m.p === 'pending' && m.n >= 1 && m.day >= from).map((m) => m.day).sort();
    const week = weekOf(today);
    const open = nights().filter((n) => Object.keys(n.holds).length >= 2).sort((a, b) => (a.night < b.night ? 1 : -1)).slice(0, 2).filter((n) => !n.paid);
    steps.push(
      ...owed.map((d): [string, () => Promise<unknown>] => ['the Pearl half', () => settlePearl(d)]),
      ['the Pearl setting', mirrorPearlMode],
      ['the week', () => sealWeek(week)],
      ['last week’s tide marks', () => payTiers(prevWeek(week), today)],
      ['this week’s tide marks', () => payTiers(week, today)],
      ...open.map((n): [string, () => Promise<unknown>] => ['a rafted night', () => settleNight(n.night)]),
    );
  }
  for (const [name, step] of steps) {
    try {
      await step();
    } catch (error) {
      report(name, error);
    }
  }
}

/** Run the reconciler now. Calls made while it runs share one more pass afterwards. */
export function settle(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await pass();
      } while (again);
    } catch (error) {
      report('settling', error);
    } finally {
      running = null;
    }
  })();
  return running;
}
