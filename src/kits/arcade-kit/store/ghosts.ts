// Ghost storage (spec 4.7): one blob per member and variant (their best run) and one per challenge dip.
import type { BatchOp } from '@/core/sdk';
import { now } from '@/core/sdk';
import { ghostFits } from '../logic/codec';
import type { GhostBlob, MemberId } from '../types';
import { C, id, json } from './io';

export type GhostDoc = GhostBlob & { at: number };

export const bestGhostId = (gameId: string, variantId: string, memberId: MemberId): string => `best.${gameId}.${variantId}.${memberId}`;
export const challengeGhostId = (challengeId: string, memberId: MemberId): string => `ch.${challengeId}.${memberId}`;

/** The ghost if it can be stored; undefined for missing, malformed or oversized ones (never an error). */
export function usableGhost(ghost: GhostBlob | undefined): GhostBlob | undefined {
  if (!ghost || ghost.v !== 1 || typeof ghost.inputs !== 'string' || !ghostFits(ghost)) return undefined;
  return { v: 1, seed: ghost.seed, rulesVersion: ghost.rulesVersion, score: ghost.score, inputs: ghost.inputs };
}

const write = (docId: string, ghost: GhostBlob): BatchOp =>
  ({ op: 'set', coll: C.ghosts, id: id(docId), data: json({ ...ghost, at: now() }) });

export const writeBestGhostOp = (gameId: string, variantId: string, me: MemberId, ghost: GhostBlob): BatchOp =>
  write(bestGhostId(gameId, variantId, me), ghost);
export const writeChallengeGhostOp = (challengeId: string, me: MemberId, ghost: GhostBlob): BatchOp =>
  write(challengeGhostId(challengeId, me), ghost);
