// Par bands for the daily pair score (spec 4.5 and 6.1), keyed "<gameId>/<variantId>".
// `shallow` is a relaxed first try (maps to 25), `deep` an excellent run (maps to 100). Lower-is-better
// variants have shallow > deep. A daily variant with no entry here is "unrated": its reveal shows both
// scores and no tide gauge, which is always safe.
//
// Values are tuned from each game's own scoring where its spec is written (Tidestack, Sea Glass Voyage,
// Raftwright, Urchin Hunt) and are first estimates for the rest. They only shape the 10..100 number; the
// clamps keep every result in range, and both phones agree because this table is static.

export interface ParBand {
  shallow: number;
  deep: number;
}

export const PAR_BANDS: Readonly<Record<string, ParBand>> = {
  'arcade-tidestack/sprint': { shallow: 3_000, deep: 15_000 },
  'arcade-seaglass-voyage/tide15': { shallow: 1_500, deep: 6_000 },
  'arcade-raftwright/deck20': { shallow: 250, deep: 1_100 },
  'arcade-urchin-hunt/solo10': { shallow: 240_000, deep: 75_000 },
  'arcade-sand-sketches/pattern10': { shallow: 360_000, deep: 120_000 },
  'arcade-hold-paws/drift': { shallow: 150, deep: 1_200 },
  'arcade-tide-tables/quick6': { shallow: 300_000, deep: 90_000 },
  'arcade-tidepool-drop/drops30': { shallow: 400, deep: 2_500 },
  'arcade-bubble-reef/shots': { shallow: 45, deep: 22 },
  'arcade-splash-duels/gauntlet3': { shallow: 900, deep: 2_700 },
  'arcade-glass-jars/pours': { shallow: 60, deep: 32 },
  'arcade-clam-clatter/launch15': { shallow: 500, deep: 3_000 },
  'arcade-pup-parade/classic': { shallow: 80, deep: 600 },
  'arcade-cairn/height': { shallow: 6, deep: 30 },
};
