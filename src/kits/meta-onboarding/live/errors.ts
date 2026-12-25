// What the server (or the lack of one) said, in this kit's words.
import { ApiError, OfflineError } from '@/core/sdk';
import type { JoinFailure } from '../types';

export function joinFailure(err: unknown): JoinFailure {
  if (err instanceof OfflineError) return 'offline';
  if (!(err instanceof ApiError)) throw err;
  if (err.code === 'raft_full') return 'full';
  if (err.code === 'rate_limited') return 'slow-down';
  // The Worker answers 'bad_code' for unknown, expired and used codes alike.
  if (err.code === 'bad_code' || err.code === 'not_found' || err.code === 'invalid') return 'unknown';
  return 'offline';
}

/** For everything else a server can answer: "we could not reach it, try again" is what the person can act on. */
export function isServerTrouble(err: unknown): boolean {
  return err instanceof OfflineError || err instanceof ApiError;
}
