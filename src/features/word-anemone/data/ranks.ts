// The seven tide ranks. Lines are shown on reaching a rank; the ring picks one of the three.
import type { Rank } from '../types';

export interface RankInfo {
  name: string;
  lines: readonly [string, string, string];
}

export const RANKS: Readonly<Record<Rank, RankInfo>> = {
  1: { name: 'Low Water', lines: ['The ring is open. Wet a paw.', 'Quiet pool, seven letters.', 'Nobody about yet but you.'] },
  2: { name: 'First Ripple', lines: ['Something stirred.', 'The pool noticed you.', 'A small splash, a good sign.'] },
  3: { name: 'Turning Tide', lines: ['Here it comes.', 'The rocks are getting wet.', 'That was not the wind.'] },
  4: { name: 'Half Tide', lines: ['Halfway up the rocks. The otters approve.', 'Shoes off. It reaches the step.', 'The crabs have moved up a floor.'] },
  5: { name: 'High Tide', lines: ['Lapping at the good towel.', 'Time to rescue the picnic.', 'The steps have gone. So have the crabs.'] },
  6: { name: 'Spring Tide', lines: ['Higher than anyone forecast.', 'The harbour master is on the roof.', 'They will be talking about this one.'] },
  7: {
    name: 'King Tide',
    lines: ['Every everyday word, and both of you in it.', 'Full to the brim, four paws in.', 'The sea has nothing left to add.'],
  },
};

export const rankName = (rank: number): string => RANKS[Math.min(7, Math.max(1, rank)) as Rank].name;
