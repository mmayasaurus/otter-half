// Look-ups over the content. An id this build does not know simply is not there.
import type { Id } from '@/kits/rpg-engine';
import type { Entry, SpeciesDef, SpotDef } from '../model';
import { SPECIES } from './species';
import { ODDITIES, SPOTS } from './spots';

export { ODDITIES, SPECIES, SPOTS };

const spots = new Map(SPOTS.map((s) => [s.id, s]));
const entries = new Map<Id, Entry>([
  ...SPECIES.map((def): [Id, Entry] => [def.id, { kind: 'fish', def }]), ...ODDITIES.map((def): [Id, Entry] => [def.id, { kind: 'oddity', def }]),
]);
const bySpot = new Map<Id, readonly SpeciesDef[]>(SPOTS.map((s) => [s.id, SPECIES.filter((f) => f.spot === s.id)]));

export const spotOf = (id: Id | undefined): SpotDef | undefined => spots.get(id ?? '');
export const entryOf = (id: Id | undefined): Entry | undefined => entries.get(id ?? '');
export const speciesAt = (spotId: Id): readonly SpeciesDef[] => bySpot.get(spotId) ?? [];
export const isRegular = (id: Id): boolean => entries.get(id)?.kind === 'fish';
