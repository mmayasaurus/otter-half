// Art is named by id only. This pack never imports an art kit (that would pull drawings into a data chunk), so the ids
// it may rely on are written down here, copied from `rpg-art` 6.4 and `rpg-art-world` 4.11.
import type { Id } from '@/kits/rpg-engine';

const cross = (shapes: string, tints: string): Id[] =>
  shapes.split(' ').flatMap((s) => tints.split(' ').map((t) => `gear-${s}-${t}`));

const numbered = (species: string): Id[] => species.split(' ').flatMap((s) => [1, 2, 3, 4].map((n) => `folk-${s}-${n}`));

/** Everything here is drawn. An id that is not here falls back to the thing's own id, which draws a neutral picture. */
export const LISTED_ART: ReadonlySet<Id> = new Set([
  ...cross('oar boathook barrel-lid ladle block-hook', 'plain tarred painted seaworn'),
  ...cross('heaving-line', 'hemp tarred dyed'),
  ...cross('windsock scarf gansey slicker apron cork-vest cloak brim-hat slipper', 'oat kelp coral ink mustard trim'),
  ...cross('lantern-pole pendant pin bell compass', 'brass pewter copper'),
  ...cross('lamp', 'red green'),
  ...cross('letter pebble ticket jar', 'plain faded bright'),
  ...numbered('urchin frog puffin gull crab newt seal angler turtle'),
  'le-ravels', 'le-left-behinds', 'le-murmurs', 'le-squalls', 'le-clingers', 'le-dawdles', 'le-reruns', 'le-tin-things', 'le-left-behinds-leaf',
  'snarl-misfile', 'snarl-cold-shoulder', 'snarl-rut',
  'center-two-gifts', 'center-shared-blanket', 'center-two-mugs',
  'region-ledger-shoals', 'region-emberglass-springs', 'region-the-becalm',
]);

/** `want` when an art kit lists it, otherwise `fallback`: the pack is complete whether or not a drawing exists. */
export function art(want: Id, fallback: Id): Id {
  return LISTED_ART.has(want) ? want : fallback;
}
