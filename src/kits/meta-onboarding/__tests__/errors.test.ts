// What the Raft's server says, in this kit's words.
import { describe, expect, it } from 'vitest';
import { ApiError, OfflineError } from '@/core/sdk';
import { joinFailure, retryTime } from '../live/errors';

describe('refused codes', () => {
  it.each([
    [new OfflineError(), 'offline'],
    [new ApiError('raft_full', '', 409), 'full'],
    [new ApiError('rate_limited', '', 429), 'slow-down'],
    [new ApiError('bad_code', '', 400, { reason: 'expired' }), 'expired'],
    [new ApiError('bad_code', '', 400, { reason: 'unknown' }), 'unknown'],
    [new ApiError('bad_code', '', 400), 'unknown'],
    [new ApiError('internal', '', 500), 'offline'],
  ])('%s', (error, want) => expect(joinFailure(error)).toBe(want));
  it('a bug is not a refusal', () => expect(() => joinFailure(new TypeError('x'))).toThrow(TypeError));
  it('knows when to try again only if the server said so', () => {
    expect(retryTime(new ApiError('rate_limited', '', 429, { retryAfter: 90 }), 1000)).toBe(91_000);
    expect(retryTime(new ApiError('rate_limited', '', 429), 1000)).toBeUndefined();
    expect(retryTime(new OfflineError(), 1000)).toBeUndefined();
  });
});
