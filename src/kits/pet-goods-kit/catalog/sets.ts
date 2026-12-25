// Sets: names and lines. Membership comes from each row's `set`. A set named after a destination holds that
// place's finds; `old-pilings` holds both the decor made from harbour things and the finds from the place.
import type { ItemDef, SetDef } from '../types';

const SET_TEXT: readonly [id: string, name: string, blurb: string][] = [
  ['first-things', 'First Things', 'What a new home starts with.'],
  ['kelp-craft', 'Kelp Craft', 'Braided, bulbed and only slightly damp.'],
  ['driftwood-wrack', 'Driftwood and Wrack', 'The sea sanded it. You found it a job.'],
  ['shell-shimmer', 'Shell Shimmer', 'For rooms that like a little light.'],
  ['tidepool', 'Tidepool', 'Small, bright, and gently damp around the edges.'],
  ['river-cabin', 'River Cabin', 'From upriver, where they chew first and ask later.'],
  ['old-pilings', 'Old Pilings', 'Cork, rope and glass from the harbour that was.'],
  ['blankets', 'The Blanket Rail', 'Something to be under.'],
  ['tall-green', 'Finds from the Tall Green', 'Picked up between the ribbons of light.'],
  ['bristle-flats', 'Finds from Bristle Flats', 'Bare rock, good company, one green sprig.'],
  ['slowwater-slough', 'Finds from Slowwater Slough', 'Nothing here was found in a hurry.'],
  ['clam-shallows', 'Finds from Clam Shallows', 'Dug by feel.'],
  ['mussel-steps', 'Finds from Mussel Steps', 'Snatched between one wave and the next.'],
  ['hush-grotto', 'Finds from Hush Grotto', 'Best looked at quietly.'],
  ['glimmer-bight', 'Finds from Glimmer Bight', 'They show up better at night.'],
  ['cove-edge', "Finds from Cove's Edge", 'Close to home and still a surprise.'],
  ['wrack', 'Wrack Line Oddments', 'The tide brought them. No further explanation.'],
  ['rock-pool', 'Rock Pool Finds', 'What the Tide Pool had at the bottom.'],
  ['turning-year', 'The Turning Year', 'One for each season that came round.'],
  ['cousins', 'From the Cousins', 'Sent by otters further along the coast.'],
  ['postcards', 'Postcards', 'Everywhere the otters have been, in three kinds of light.'],
  ['keepstones', 'Keepstones', 'Every otter keeps one good rock.'],
];

/** Sets with at least one member. Wraps are not a collection, so they have no set here. */
export function buildSets(items: readonly ItemDef[]): SetDef[] {
  return SET_TEXT
    .map(([id, name, blurb]) => ({ id, name, blurb, itemIds: items.filter((d) => d.set === id).map((d) => d.id).sort() }))
    .filter((s) => s.itemIds.length > 0);
}
