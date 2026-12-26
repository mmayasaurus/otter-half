// Ear Mode pins (spec 4.11).
import { EAR_MS, EAR_NOTE_MAX, EAR_PROMPT_MS } from '../model';
import type { EarMode, EarPin, MonthKey } from '../model';

export function isActive(pin: EarPin | null | undefined, t: number): pin is EarPin {
  return Boolean(pin) && pin!.kind === 'ear' && pin!.endedAt === undefined && t < pin!.expiresAt;
}

/** Expired without being closed, and still inside the day after expiry: ask the speaker once. */
export function needsPrompt(pin: EarPin | null | undefined, t: number): boolean {
  if (!pin || pin.kind !== 'ear' || pin.endedAt !== undefined) return false;
  return t >= pin.expiresAt && t < pin.expiresAt + EAR_PROMPT_MS;
}

export function anyActive(pins: Array<EarPin | null | undefined>, t: number): boolean {
  return pins.some((p) => isActive(p, t));
}

const STEPS: Readonly<Record<string, number>> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
/** Where an arrow key goes in a list of choices, round and round. Null for every other key. */
export function choiceAfter(key: string, index: number, count: number): number | null {
  const step = STEPS[key];
  return step === undefined || count === 0 ? null : (index + step + count) % count;
}

export function cleanNote(note: string | undefined): string | undefined {
  const n = (note ?? '').replace(/\s+/g, ' ').trim().slice(0, EAR_NOTE_MAX);
  return n || undefined;
}

export function newPin(mode: EarMode, note: string | undefined, t: number, marker: { m: MonthKey; id: string }): EarPin {
  const pin: EarPin = { kind: 'ear', mode, startedAt: t, expiresAt: t + EAR_MS, marker };
  const n = cleanNote(note);
  if (n) pin.note = n;
  return pin;
}
