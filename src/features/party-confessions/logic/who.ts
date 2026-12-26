// Who a Which Otter? tile means (spec 4.2). A member id is stored, never "me" or "you", so both phones name the same otter.
import type { MemberId } from '@/kits/party-play-kit';
import { PARTNER_PLACEHOLDER } from '../config';
import type { Seats, Who, WhoAnswer } from './types';

export type Tile = 'me' | 'you' | 'both' | 'neither';

export function toStored(tile: Tile, me: MemberId, partner: MemberId | null): WhoAnswer {
  if (tile === 'me') return me;
  if (tile === 'you') return partner ?? PARTNER_PLACEHOLDER;
  return tile;
}

export function tileOf(stored: string, me: MemberId): Tile {
  if (stored === 'both' || stored === 'neither') return stored;
  return stored === me ? 'me' : 'you';
}

/** Anything that is not one of the two seats (the placeholder, a member who has gone) means the seat that did not write it. */
export function normalizeWho(raw: string, authorId: MemberId, seats: Seats): Who {
  if (raw === 'both' || raw === 'neither' || seats.includes(raw)) return raw;
  return seats[0] === authorId ? seats[1] : seats[0];
}

export function nameOfPick(who: Who, people: readonly { id: string; name: string }[]): string {
  if (who === 'both') return 'Both';
  if (who === 'neither') return 'Neither';
  return people.find((p) => p.id === who)?.name ?? 'An otter';
}
