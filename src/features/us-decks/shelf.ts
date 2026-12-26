// Lantern Decks — which part of the shelf a deck stands on (spec section 4.2). Pure.
import type { Depth, Pack } from '@/kits/us-prompt-kit';
import { DEPTHS } from '@/kits/us-prompt-kit';
import { MIN_PLAYABLE } from './session';

export type TileState = 'open' | 'low' | 'topic' | 'depth';
export interface Availability { open: boolean; reason?: 'topic' | 'depth'; playable: number }

export function tileState(a: Availability): TileState {
  if (!a.open) return a.reason === 'topic' ? 'topic' : 'depth';
  return a.playable >= MIN_PLAYABLE ? 'open' : 'low';
}

export interface Tile { pack: Pack; state: TileState; playable: number }

/**
 * The two shelves, both in the kit's order. Until the cards themselves have loaded, a playable count means nothing
 * (it is 0 for every deck), so nothing is called "low" before `counted`.
 */
export function sections(packs: readonly Pack[], availabilityOf: (p: Pack) => Availability, counted: boolean): { open: Tile[]; closed: Tile[] } {
  const tiles = packs.map((pack): Tile => {
    const a = availabilityOf(pack);
    const state = tileState(a);
    return { pack, state: state === 'low' && !counted ? 'open' : state, playable: a.playable };
  });
  return { open: tiles.filter((t) => t.state === 'open'), closed: tiles.filter((t) => t.state !== 'open') };
}

export function depthRange([from, to]: readonly [Depth, Depth]): string {
  return from === to ? DEPTHS[from].label : `${DEPTHS[from].label} to ${DEPTHS[to].label}`;
}
