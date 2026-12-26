// The reconciler (spec 4.14): finishes whatever a closed app or a lost connection left undone. Idempotent.
import { setGrowth } from '@/kits/pet-otter-kit';
import { day } from '@/core/services';
import { addDays, prevWeek, weekOf } from './logic/dates';
import { hideWholeItems } from './items';
import { settleNight } from './nights';
import { payBackOwed } from './payback';
import { owedBefore, settlePearl } from './pearl';
import { mirrorPearlMode } from './pearlMode';
import { payTiers, sealWeek } from './pool';
import { closeLowTide } from './rest';
import { crewOrNull, ensureCove, knownTideDays, nights, noNetwork, report } from './store';
import { tideDaysOf } from './tides';
import { tidyNights, tidyPaws } from './tidy';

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
    const owed = owedBefore(addDays(today, 1)).map((m) => m.day);
    const week = weekOf(today);
    const open = nights().filter((n) => Object.keys(n.holds).length >= 2).sort((a, b) => (a.night < b.night ? 1 : -1)).slice(0, 2).filter((n) => !n.paid);
    steps.push(
      ...owed.map((d): [string, () => Promise<unknown>] => ['the Pearl half', () => settlePearl(d)]),
      ['keeping my goals to myself', hideWholeItems],
      ['the Pearl setting', mirrorPearlMode],
      ['the week', () => sealWeek(week)],
      ['last week’s tide marks', () => payTiers(prevWeek(week), today)],
      ['this week’s tide marks', () => payTiers(week, today)],
      ['returning Shells', payBackOwed],
      ...open.map((n): [string, () => Promise<unknown>] => ['a rafted night', () => settleNight(n.night)]),
      ['last night’s invitation', tidyNights],
      ['a side-by-side invitation', tidyPaws],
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
