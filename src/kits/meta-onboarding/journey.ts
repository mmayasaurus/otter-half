import type { Journey } from './types';

export function useJourney(): Journey {
  return {
    crates: [], planks: [], journeyDay: 0, todayDone: false, allOpened: false, raftBuilt: false,
    open: async () => {}, openAll: async () => {},
  };
}
