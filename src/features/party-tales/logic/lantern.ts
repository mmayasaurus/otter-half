// Turning pages together without a host (spec 4.11). Every message carries the whole state, so a lost, repeated or late
// one changes nothing that the next does not put right.

export interface Lamp {
  on: boolean;
  /** The page I am on. */
  p: number;
  /** I have tapped "Turn the page" on page p. */
  ready: boolean;
  /** Where "We know this bit" would take me. */
  skip?: number;
}

export type LanternMsg =
  | ({ t: 'l'; sid: string } & Lamp)
  | { t: 'q'; sid: string };

export const FRESH_MS = 12_000;
export const BEAT_MS = 5_000;

export interface Heard { lamp: Lamp; at: number }

export const isFresh = (heard: Heard | null, now: number): boolean => heard !== null && now - heard.at < FRESH_MS;

/** The page to be on now. The same as `mine.p` means: stay. */
export function lanternStep(mine: Lamp, theirs: Lamp): number {
  if (!mine.ready) return mine.p;
  const next = mine.p + 1;
  if (theirs.p > mine.p) return Math.min(mine.skip ?? next, theirs.p); // their turn arrived first
  if (theirs.p < mine.p || !theirs.ready) return mine.p;
  return mine.skip !== undefined && theirs.skip !== undefined ? Math.max(next, Math.min(mine.skip, theirs.skip)) : next;
}

/** Where both start when the second lantern is lit. */
export const meetAt = (mine: Lamp, theirs: Lamp): number => Math.min(mine.p, theirs.p);

export type LanternView = 'none' | 'invited' | 'waiting' | 'asked' | 'lit';

/** What to show, from my lamp, theirs, and whether they have this tale open. */
export function lanternView(mineOn: boolean, theirsOn: boolean, partnerHere: boolean): LanternView {
  if (mineOn) return theirsOn ? 'lit' : 'waiting';
  if (theirsOn) return 'asked';
  return partnerHere ? 'invited' : 'none';
}

/** A message from the other phone, checked: it is only as good as the network it came over. */
export function readMsg(raw: unknown): LanternMsg | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const m = raw as Record<string, unknown>;
  if (typeof m.sid !== 'string') return null;
  if (m.t === 'q') return { t: 'q', sid: m.sid };
  if (m.t !== 'l' || typeof m.on !== 'boolean' || typeof m.ready !== 'boolean' || !Number.isInteger(m.p) || (m.p as number) < 0) return null;
  const skip = Number.isInteger(m.skip) ? { skip: m.skip as number } : {};
  return { t: 'l', sid: m.sid, on: m.on, p: m.p as number, ready: m.ready, ...skip };
}
