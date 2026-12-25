// window.__almanacDev for the two-phone scenario: sets the day, stamps days and opens the paths on this page only.
// Reached through a dynamic import behind import.meta.env.DEV, so it never ships.
import { COLL, RAFT_DOC } from '../docs';
import { ports, setAlmanacPorts } from '../ports';
import { almanacCore } from '../store';
import type { ChartDayIn, DayKey } from '../types';

export interface AlmanacDev {
  setDay(day: DayKey): void;
  /** Stamps the current day for one of us or for both; `hold` completes the Paw Hold. */
  stamp(who: 'me' | 'both', hold?: boolean): void;
  openPaths(): void;
  setPairedDay(day: DayKey): Promise<void>;
  /** What this phone knows, for assertions. */
  read(): { day: DayKey; paired: DayKey | null; earned: string[]; prep: number; steps: Record<string, number> };
}

declare global {
  interface Window { __almanacDev?: AlmanacDev }
}

export function installAlmanacDev(): void {
  if (window.__almanacDev) return;
  const real = ports().localDay;
  const chart = new Map<DayKey, ChartDayIn>();
  let day: DayKey | null = null;
  const today = () => day ?? real();

  window.__almanacDev = {
    setDay(next) {
      day = next;
      setAlmanacPorts({ localDay: (memberId, atMs) => (atMs === undefined ? today() : real(memberId, atMs)), chart: () => [...chart.values()] });
    },
    stamp(who, hold = false) {
      const d = today();
      const old = chart.get(d);
      const stamps = Math.max(old?.stamps ?? 0, who === 'both' ? 2 : 1) as ChartDayIn['stamps'];
      chart.set(d, { day: d, stamps, held: hold || (old?.held ?? false) });
      setAlmanacPorts({ chart: () => [...chart.values()] });
    },
    openPaths() {
      const openedAt = Date.parse(`${today()}T12:00:00Z`);
      setAlmanacPorts({ unlock: () => ({ open: true, openedAt, rule: { level: 9, day: 18 } }) });
    },
    async setPairedDay(pairedDay) {
      await almanacCore().data.merge(COLL.settings, RAFT_DOC, { pairedDay });
    },
    read() {
      const s = almanacCore().snap();
      return {
        day: s.today, paired: s.settings.pairedDay, earned: s.earned.map((e) => e.itemRef),
        prep: almanacCore().data.list(COLL.prep).length,
        steps: Object.fromEntries(Object.values(s.paths.progress).map((p) => [p.pathId, p.steps])),
      };
    },
  };
}
