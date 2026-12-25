// Error classes of the kit (spec 3.13).

export type ArcadeErrorCode = 'unknown-game' | 'unknown-variant' | 'bad-score' | 'context-mismatch';
export class ArcadeError extends Error {
  code: ArcadeErrorCode;
  constructor(code: ArcadeErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'ArcadeError';
    this.code = code;
  }
}

export type ChallengeErrorCode = 'not-paired' | 'not-duel' | 'too-many' | 'not-found' | 'not-allowed';
export class ChallengeError extends Error {
  code: ChallengeErrorCode;
  constructor(code: ChallengeErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'ChallengeError';
    this.code = code;
  }
}

export type SealedPairErrorCode = 'already-put' | 'not-paired';
export class SealedPairError extends Error {
  code: SealedPairErrorCode;
  constructor(code: SealedPairErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'SealedPairError';
    this.code = code;
  }
}
