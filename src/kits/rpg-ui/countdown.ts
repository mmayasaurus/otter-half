import { COPY, say } from './copy';

const MIN = 60_000;

/** A deliberately soft line about when Fray may step in. It only ever counts toward an option opening. */
export function frayLine(leftMs: number): string {
  if (leftMs <= 0) return say(COPY.frayReady);
  if (leftMs < 2 * MIN) return say(COPY.frayAlmost);
  if (leftMs <= 90 * MIN) return say(COPY.frayMinutes, { n: Math.ceil(leftMs / (5 * MIN)) * 5 });
  return say(COPY.frayHours, { n: Math.ceil(leftMs / (60 * MIN)) });
}
