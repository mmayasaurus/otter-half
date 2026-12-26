import type { Id } from '@/kits/rpg-engine';
import type { ChapterId } from './ids';

export interface ChapterEntry {
  id: ChapterId;
  index: number;
  title: string;
  regionId: Id;
  packId: 'rpg-pack-shallows' | 'rpg-pack-midwaters' | 'rpg-pack-deeps';
  /** Expected party level on entry and at the Snarl. */
  levelBand: readonly [number, number];
  /** True when the pack's folder exists in this build. */
  available: boolean;
}

type Row = readonly [title: string, regionId: Id, from: number, to: number];

const ROWS: readonly Row[] = [
  ['Two Ends', 'pebble-harbor', 1, 2],
  ['Too Much of a Good Thing', 'greenhush', 4, 8],
  ['What I Thought You Said', 'the-mutterings', 9, 11],
  ['Postage Due', 'tin-whistle-cliffs', 12, 14],
  ['A Place for Everything', 'ledger-shoals', 14, 15],
  ['Lukewarm', 'emberglass-springs', 15, 17],
  ['Going in Circles', 'the-becalm', 17, 18],
  ['Lanterns', 'winterline', 18, 20],
  ['Lost and Found', 'belowdecks', 20, 22],
  ['The Long Hold', 'the-first-mooring', 22, 24],
];

const packFor = (index: number): ChapterEntry['packId'] =>
  index < 4 ? 'rpg-pack-shallows' : index < 7 ? 'rpg-pack-midwaters' : 'rpg-pack-deeps';

/** The ten chapters of the Adventure, whether or not their pack is in this build. */
export function buildManifest(hasPack: (packId: ChapterEntry['packId']) => boolean): { readonly chapters: readonly ChapterEntry[] } {
  return {
    chapters: ROWS.map(([title, regionId, from, to], index) => {
      const packId = packFor(index);
      return { id: `ch${index}` as ChapterId, index, title, regionId, packId, levelBand: [from, to], available: hasPack(packId) };
    }),
  };
}
