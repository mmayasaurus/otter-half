// "Now" for this game. In development the two-phone scenario may move it, to reach the day after tomorrow in a second.
import { now } from '@/core/sdk';

let offset = 0;

export const clock = (): number => now() + offset;

export function setClockOffset(ms: number): void {
  if (import.meta.env.DEV) offset = ms;
}
