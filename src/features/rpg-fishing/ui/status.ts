// The one line that always says in words what is going on, and what the thumb is asked to do.
import { rollInt } from '@/kits/rpg-engine';
import { entryOf } from '../content';
import { GONE, LEAD_IN, STATUS, T, TEACH, ZONE_NAME } from '../content/lines';
import { zoneOf } from '../logic/cast';
import type { Game, Phase } from '../logic/phases';
import { CAST, REEL } from '../logic/tuning';
import { say } from '../say';

export interface Mood {
  /** Which of the four ways of saying it this cast uses. */
  voice: number; gone: number; hint: 'hold' | 'let-go';
  /** Seconds since the line last eased off. */
  eased: number;
  /** What the landing said, when it was more than a name and a size. */
  landed: string;
}
export function voiceOf(g: Game, m: Mood): void {
  // the first cast of a visit speaks plainly
  m.voice = g.plan && g.casts > 1 ? rollInt(g.o.seed, `fishing.${g.plan.castId}.say`, 4) : 0;
  m.gone = g.plan ? rollInt(g.o.seed, `fishing.${g.plan.castId}.line`, 6) : 0;
}

const ORDER: Readonly<Record<Phase, number>> = { ready: 0, aiming: 1, flying: 2, waiting: 3, nibble: 4, take: 5, reeling: 6, landed: 7, gone: 8 };
/** One number that changes whenever anything below would say something else. */
export function moodKey(g: Game, m: Mood): number {
  const flags = (g.leadIn > 0 ? 1 : 0) + (g.early > 0 ? 2 : 0) + (g.teaching && g.reel !== null && g.reel.t < REEL.frozen ? 4 : 0) + (m.eased < 1.6 ? 8 : 0)
    + (m.hint === 'hold' ? 16 : 0) + (g.winding ? 32 : 0) + (g.down ? 64 : 0) + (g.o.taps() ? 128 : 0);
  const zone = g.d < CAST.near ? 0 : g.d < CAST.middle ? 1 : 2;
  return ((((g.casts % 1024) * 9 + ORDER[g.phase]) * 3 + zone) * 3 + g.side + 1) * 256 + flags;
}

export function stripOf(g: Game, m: Mood): string {
  const of = (set: readonly string[]): string => set[m.voice % set.length]!;
  if (g.leadIn > 0) return LEAD_IN;
  switch (g.phase) {
    case 'ready': return STATUS.ready[g.casts % 4]!;
    case 'aiming': case 'flying': return say({ t: STATUS.aim[g.casts % 4]! }, { zone: ZONE_NAME[zoneOf(g.d)] });
    case 'waiting': return g.early > 0 ? of(STATUS.early) : of(STATUS.waiting);
    case 'nibble': return g.early > 0 ? of(STATUS.early) : of(STATUS.nibble);
    case 'take': return g.o.taps() ? say(T.takeTap) : of(STATUS.take);
    case 'reeling': {
      if (g.teaching && g.reel!.t < REEL.frozen) return g.o.taps() ? say(T.teachTap) : TEACH;
      if (m.eased < 1.6) return of(STATUS.ease);
      return g.side > 0 ? of(STATUS.tight) : g.side < 0 ? of(STATUS.slack) : of(STATUS.wind);
    }
    case 'landed': return m.landed;
    default: return GONE[g.gone ?? 'slipped'][m.gone]!;
  }
}
export function verbOf(g: Game, m: Mood): string {
  const taps = g.o.taps();
  switch (g.phase) {
    case 'ready': return say(taps ? T.verbTapReady : T.verbReady);
    case 'aiming': return say(T.verbAim);
    case 'flying': case 'waiting': case 'nibble': return say(T.verbWait);
    case 'take': return say(T.verbTake);
    case 'reeling': return taps ? say(g.winding ? T.verbEase : T.verbWind) : say(m.hint === 'hold' ? T.verbHold : T.verbLetGo);
    default: return say(T.verbAgain);
  }
}
export const landedLine = (species: string, size: string | null): string => {
  const { name } = entryOf(species)!.def;
  return size ? say(T.landed, { fish: name, size }) : say(T.landedOdd, { fish: name });
};
