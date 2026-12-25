import type { GoodsErrorCode } from '../types';

export class GoodsError extends Error {
  code: GoodsErrorCode;
  constructor(code: GoodsErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'GoodsError';
    this.code = code;
  }
}
/** By name, so errors from a second copy of the SDK (tests, hot reload) are still recognised. */
export const isConflict = (e: unknown): boolean => e instanceof Error && e.name === 'ConflictError';
export const isOffline = (e: unknown): boolean => e instanceof Error && e.name === 'OfflineError';
