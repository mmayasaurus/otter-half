// Comfort levels and the "passed my best" switch (spec 4.6): one open document per member.
import { db } from '@/core/sdk';
import { DEFAULT_COMFORT, asComfort } from '../logic/comfort';
import type { ArcadeGameId, ComfortLevel } from '../types';
import { C, id, who } from './io';

export interface ComfortDoc { levels?: Partial<Record<ArcadeGameId, ComfortLevel>>; pings?: { beatBest?: boolean }; }

export const levelIn = (doc: ComfortDoc | undefined, gameId: ArcadeGameId): ComfortLevel =>
  doc?.levels?.[gameId] ? asComfort(doc.levels[gameId]) : DEFAULT_COMFORT;

/** Default on. */
export const wantsPings = (doc: ComfortDoc | undefined): boolean => doc?.pings?.beatBest !== false;

export const setLevel = (gameId: ArcadeGameId, level: ComfortLevel): Promise<unknown> =>
  db.merge(C.comfort, id(who().me.id), { levels: { [gameId]: asComfort(level) } });

export const setPings = (on: boolean): Promise<unknown> => db.merge(C.comfort, id(who().me.id), { pings: { beatBest: on } });

