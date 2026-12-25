import type { CoveErrorCode } from './types';

/** Thrown (as a rejected promise) by kit calls that were refused for a reason the caller can act on. */
export class CoveError extends Error {
  code: CoveErrorCode;
  constructor(code: CoveErrorCode, message?: string) {
    super(message ?? `pet-cove-kit: ${code}`);
    this.name = 'CoveError';
    this.code = code;
  }
}
