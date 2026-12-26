/**
 * Version of the generators. Bump whenever any generator would return a different payload for the same seed
 * and dictionary (algorithm, constants, dice, pack order). Do not bump for new helpers, solver speed-ups or
 * new optional payload fields.
 */
export const GEN_VERSION = 2;

/** Thrown only when a generator cannot produce anything at all (practically unreachable). */
export class ForgeError extends Error {
  readonly code: 'exhausted';
  constructor(code: 'exhausted' = 'exhausted', message?: string) {
    super(message ?? `Puzzle Forge could not make a puzzle (${code}).`);
    this.name = 'ForgeError';
    this.code = code;
  }
}
