import type { Refusal } from './types';
import { STRINGS } from './strings';

/** Why a transaction was refused. `reason` is stable; show `rpgErrorLine(reason)`. */
export class RpgError extends Error {
  readonly reason: Refusal;
  constructor(reason: Refusal, detail?: string) {
    super(detail ? `${reason}: ${detail}` : reason);
    this.name = 'RpgError';
    this.reason = reason;
  }
}

/** A document written by a newer build than this one. */
export class NewerThanMe extends Error {
  constructor(what = 'This document') {
    super(`${what} was written by a newer version`);
    this.name = 'NewerThanMe';
  }
}

/** Friendly, ready-to-show copy. */
export function rpgErrorLine(reason: Refusal): string {
  return STRINGS[`refusal.${reason}`];
}
