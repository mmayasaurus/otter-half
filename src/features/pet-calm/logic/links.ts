// Links between Still Water and its neighbours. Nothing here writes, grants or notifies: a link is an offer.
import { fill } from '../content/lines';
import type { EntryId, MenuEntry, Query, Variant } from '../types';
import { withQuery } from './params';

export const SELF = 'pet-calm';

/** The route inside this module that starts an entry at once. */
export function entryRoute(entry: MenuEntry, variant: Variant, kept: Query = {}): string {
  switch (entry.tool) {
    case 'breath':
      return withQuery('/breath/go', { pattern: entry.id, seconds: variant.seconds ?? entry.lengthsSec[0], ...kept });
    case 'sweep':
      return withQuery('/sweep', kept);
    case 'unknot':
      return withQuery('/unknot', { stops: variant.stops, ...kept });
    case 'listen':
      return withQuery('/sound', { scape: variant.scape, ...kept });
    default:
      return '/';
  }
}

/** The public deep link of an entry, for other modules and the partner's phone. */
export function entryLink(entry: MenuEntry, variant: Variant): string {
  switch (entry.tool) {
    case 'breath':
      return withQuery('/', { tool: 'breath', pattern: entry.id, seconds: variant.seconds });
    case 'sweep':
      return withQuery('/', { tool: 'grounding' });
    case 'unknot':
      return withQuery('/', { tool: 'release', stops: variant.stops });
    case 'listen':
      return withQuery('/', { tool: 'sound', scape: variant.scape });
    default:
      return withQuery('/', { tool: 'pause', id: entry.id });
  }
}

/** Forage's goal editor, prefilled (path inside `pet-goals`). */
export function pinLink(entry: MenuEntry, names: { length?: string; scape?: string } = {}): string {
  const title = fill(entry.pin.title, { length: names.length ?? '1 min', scape: names.scape ?? 'quiet sound' });
  return withQuery('/new', { title, icon: entry.pin.icon, tiny: entry.pin.tiny, kind: entry.kind, launch: entry.pin.launch });
}

/** Tide Breath in Tandem (path inside `pet-rituals`). */
export function duetLink(pattern: EntryId, seconds: number): string {
  return withQuery('/', { tool: 'duet', pattern, seconds: Math.round(seconds), from: SELF });
}

/**
 * A note for my partner's pocket that carries the tool (path inside `pet-pockets`). Stage 2: no row uses it until
 * Pockets documents the prefill (docs/requests/pet-calm--favourite.md).
 */
export function favouriteLink(entry: MenuEntry, variant: Variant): string {
  return withQuery('/slip', {
    kind: 'note',
    text: `Try my favourite: ${entry.name}`,
    link: `/f/${SELF}${withQuery(entryLink(entry, variant), { from: 'pet-pockets' })}`,
    from: SELF,
  });
}
