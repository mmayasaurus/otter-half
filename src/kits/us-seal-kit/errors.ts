import type { SealErrorCode } from './types';

export class SealError extends Error {
  code: SealErrorCode;
  constructor(code: SealErrorCode, message?: string) {
    super(message ?? SEAL_ERROR_COPY[code] ?? FALLBACK);
    this.name = 'SealError';
    this.code = code;
  }
}

const FALLBACK = "That didn't work. Nothing was lost.";

/** Section 6.5 of the spec. Codes without a row fall back to the generic line. */
export const SEAL_ERROR_COPY: Partial<Record<SealErrorCode, string>> = {
  offline: "You're out of range. That one needs a connection; your words are saved as a draft.",
  'already-open': "Too late to change: it's already open on their side.",
  'nothing-sealed': "There's nothing sealed here yet.",
  removed: 'You took this one back, so it\'s closed.',
  'not-open-yet': 'Not yet. It opens when its moment comes.',
  'too-big': "That's a bit too long to seal. Trim it a little?",
  busy: "The tide's choppy. Try that once more.",
};

/** Warm, ready-to-toast copy for anything a kit action can throw. */
export function sealErrorMessage(e: unknown): string {
  if (e instanceof SealError) return SEAL_ERROR_COPY[e.code] ?? FALLBACK;
  if (e && typeof e === 'object' && 'code' in e) {
    const code = (e as { code: unknown }).code;
    if (typeof code === 'string' && code in SEAL_ERROR_COPY) return SEAL_ERROR_COPY[code as SealErrorCode] ?? FALLBACK;
  }
  if (e instanceof Error && e.name === 'OfflineError') return SEAL_ERROR_COPY.offline ?? FALLBACK;
  if (e instanceof Error && e.name === 'ConflictError') return SEAL_ERROR_COPY.busy ?? FALLBACK;
  return FALLBACK;
}
