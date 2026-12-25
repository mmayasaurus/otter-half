// Every number of the module (spec section 4), and the shorter waits the two-phone script uses in dev builds.
export const MODULE = 'pet-rituals';
export const ECHOES = 'pet-rituals.echoes';

export const ECHO = {
  minRecordMs: 60_000, maxRecordMs: 180_000, hardStopMs: 190_000, idleStopMs: 20_000,
  bounceMs: 600, inMinMs: 1500, inMaxMs: 10_000, outMinMs: 1500, outMaxMs: 14_000,
  minCycleMs: 6000, roundMs: 50, minCycles: 4, minKeepMs: 45_000,
  perRecorder: 5, noteMax: 60, gentlerScale: 0.75, leadInMs: 3000, resumeLeadInMs: 1500, countAfterSec: 30,
} as const;
export const PHASE = { tolMs: 900, staleMs: 15_000, streakForFlourish: 3 } as const;
export const LANTERN = {
  totalMin: 30, nightAtMin: 10, lowFrom: 2 / 3, maxSkyDim: 0.5, glowShrink: 0.45,
  logAfterMin: 5, autoCloseMin: 90, lineMax: 60, customMax: 40, nightEndHour: 5,
} as const;
export const RAFT = { asleepMinMs: 8 * 3_600_000, nightLightAfterMs: 20_000, holdMs: 3000, padSize: 148 } as const;

/** What decides whether a recording is an echo. */
export interface KeepRule { minRecordMs: number; minCycles: number; minKeepMs: number }
const KEEP: KeepRule = { minRecordMs: ECHO.minRecordMs, minCycles: ECHO.minCycles, minKeepMs: ECHO.minKeepMs };
/** `fast=1`, development builds only: an echo needs 8 seconds and two breaths. */
const FAST_KEEP: KeepRule = { minRecordMs: 8000, minCycles: 2, minKeepMs: 8000 };
export const keepRule = (fast: boolean): KeepRule => (fast ? FAST_KEEP : KEEP);
/** How fast lantern time runs against the clock: sixty times as fast with `fast=1`. */
export const lanternSpeed = (fast: boolean): number => (fast ? 60 : 1);
