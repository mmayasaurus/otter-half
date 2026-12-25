import { COVE_PLACES } from './content/places';
import { nightKeyIn } from './logic/raftMath';
import type { LocalDay, ServerTime } from './types';

export const nightKey = (at: ServerTime): LocalDay => nightKeyIn(at);
export const useCovePlaces = (): typeof COVE_PLACES => COVE_PLACES;
