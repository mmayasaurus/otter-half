// Small builders shared by the unit tests of the den's rules.
import type { OwnedItem } from '@/kits/pet-goods-kit';
import type { DenState, MemberId, Nooks, PieceDef, Placement, RoomKey, Spot, Zone } from '../types';
import { buildState, type PlacementRow } from './pieces';

export const ME = 'm-me';
export const YOU = 'm-you';
export const NOOKS: Nooks = [ME, YOU];
export const T0 = 1_800_000_000_000;

export interface Fake {
  id: string;
  zone?: Zone;
  w?: number;
  h?: number;
  owner?: OwnedItem['owner'];
  at?: RoomKey | 'chest' | 'stowed';
  spot?: Partial<Spot>;
  rev?: number;
  pending?: boolean;
  moved?: Partial<Placement['moved']>;
  extra?: Partial<Placement>;
}

export function den(fakes: Fake[], opts: { nooks?: Nooks; claims?: ReadonlySet<string> } = {}): DenState {
  const nooks = opts.nooks ?? NOOKS;
  const defs = new Map<string, PieceDef>();
  const rows = new Map<string, PlacementRow>();
  const owned: OwnedItem[] = fakes.map((f, i) => {
    const zone = f.zone ?? 'floor';
    defs.set(f.id, { itemId: `item-${f.id}`, name: f.id, zone, w: f.w ?? 1, h: f.h ?? (zone === 'rack' ? 2 : 1), animated: false });
    if (f.at) {
      const nookOf: MemberId | null = f.at === 'west' ? nooks[0] : f.at === 'east' ? nooks[1] : null;
      const room = nookOf ? 'nook' : (f.at as 'commons' | 'chest' | 'stowed');
      const data: Placement = {
        itemId: `item-${f.id}`,
        ...(room === 'nook' || room === 'commons' ? { zone, ...f.spot } : {}),
        room, ...(nookOf ? { nookOf } : {}),
        moved: { by: ME, at: T0, kind: 'place', ...f.moved },
        ...f.extra,
      };
      rows.set(f.id, { id: f.id, data, rev: f.rev ?? 1, pending: f.pending ?? false });
    }
    return { id: f.id, itemId: `item-${f.id}`, owner: f.owner ?? ME, acquiredAt: T0 + i, via: 'starter' };
  });
  return buildState({ nooks, owned, rows, ...(opts.claims ? { claims: opts.claims } : {}), defOf: (item) => defs.get(item.id) ?? null });
}
