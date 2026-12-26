import type { TraitId } from '@/kits/rpg-engine';

/** What a Trait is for, in a few words. */
export const TRAIT_FOR: Readonly<Record<TraitId, string>> = {
  brawn: 'Lifting, hauling and standing your ground',
  finesse: 'Small knots, quick paws and tidy work',
  wits: 'Noticing, working it out, reading the notice',
  heart: 'Kind words, patience and good company',
};

/** Three example checks for each Trait, up to 60 characters. */
export const CHECKS: Readonly<Record<TraitId, readonly [string, string, string]>> = {
  brawn: [
    'Haul open a gate that has settled in.',
    'Bring the good table home, upstairs.',
    'Hold a mooring line through one rude wave.',
  ],
  finesse: [
    'Thread a line through a very small ring.',
    'Fold a map the way it came.',
    'Lift the kettle lid without a clink.',
  ],
  wits: [
    'Read a timetable written by an optimist.',
    'Work out which of the six keys is lying.',
    'Spot the one buoy that moved overnight.',
  ],
  heart: [
    'Talk a gull out of a grudge.',
    'Sit with a sulking fog until it lifts.',
    'Thank a door for its years of service.',
  ],
};
