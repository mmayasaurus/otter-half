import type { LocalDay, MeDoc } from '../types';

/** The day's first kind act logs one care entry; everything after it that day logs none. */
export const kindnessDue = (me: Pick<MeDoc, 'kindDay'> | undefined, today: LocalDay): boolean => me?.kindDay !== today;
