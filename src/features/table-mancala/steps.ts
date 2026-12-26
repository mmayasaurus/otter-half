// From the engine's events to the board kit's animation steps. Pure, so a test can fold them over the counts.
import { semitones } from '@/core/fx';
import type { BoardAnim } from '@/kits/table-board-kit';
import { store } from './rules';
import type { MancalaEvent } from './rules';

/** From here on a chain gets its "×3". */
export const FLOURISH_FROM = 3;
/** My own scoop of this many is felt as well as heard. */
export const HEAVY_SCOOP = 8;

const splash = (count: number) => ({ name: 'splash', volume: Math.min(0.8, 0.4 + 0.03 * count) }) as const;
/** Two semitones higher for each extra turn of a visit, up to an octave. */
export const chime = (chain: number) => ({ name: 'combo', pitch: semitones(2 * Math.min(chain - 1, 6)), volume: 0.6 }) as const;

export function stepsFor(events: readonly MancalaEvent[]): BoardAnim[] {
  return events.flatMap((e): BoardAnim[] => {
    switch (e.t) {
      case 'sow': return [{ t: 'sow', from: e.from, path: e.path }];
      case 'capture': return [{ t: 'scoop', from: e.count > 1 ? [e.pit, e.opposite] : [e.pit], to: store(e.seat), sfx: splash(e.count) }];
      case 'again': return [{ t: 'pulse', cell: store(e.seat), sfx: chime(e.chain) }];
      case 'sweep': return [{ t: 'scoop', from: e.from, to: store(e.seat), sfx: splash(e.count) }];
      default: return []; // a swap cross-fades, and the end is the shell's to celebrate
    }
  });
}
