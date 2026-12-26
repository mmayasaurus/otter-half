// What the server (or the lack of one) said, in this kit's words.
import { ApiError, OfflineError } from '@/core/sdk';
import type { JoinFailure } from '../types';

export function joinFailure(err: unknown): JoinFailure {
  if (err instanceof OfflineError) return 'offline';
  if (!(err instanceof ApiError)) throw err;
  if (err.code === 'raft_full') return 'full';
  if (err.code === 'rate_limited') return 'slow-down';
  if (err.code === 'bad_code' && err.reason === 'expired') return 'expired';
  if (err.code === 'bad_code' || err.code === 'not_found' || err.code === 'invalid') return 'unknown';
  return 'offline';
}

/** When the server wants to be asked again, as a time on this phone's clock. */
export const retryTime = (err: unknown, at: number): number | undefined =>
  err instanceof ApiError && err.retryAfter !== undefined ? at + err.retryAfter * 1000 : undefined;

/** For everything else a server can answer: "we could not reach it, try again" is what the person can act on. */
export function isServerTrouble(err: unknown): boolean {
  return err instanceof OfflineError || err instanceof ApiError;
}
