// The live facts the plain send functions need but cannot read from hooks: connection and partner presence.
// App.tsx keeps them current. Who is signed in comes straight from the session.
import { db, session } from '@/core/sdk';
import type { Member, Space } from '@/core/sdk';
import { STICKERS } from '@/kits/us-common-kit';
import { tapLabel } from '../content/quickTaps';
import type { Labels } from '../model';

interface Live { online: boolean; partnerInThread: boolean }
let live: Live = { online: false, partnerInThread: false };

export function setLive(next: Live): void {
  live = next;
}
export const isOnline = (): boolean => live.online;
/** Their phone has the thread open, unlocked, in front of them (spec 4.10). */
export const partnerInThread = (): boolean => live.partnerInThread;

export interface People { me: Member; partner: Member | null; space: Space }
/** The signed-in pair. Features only render with a ready session, so a missing one is a programming error. */
export function people(): People {
  const { me, partner, space } = session.get();
  if (!me || !space) throw new Error('us-chat: used without a signed-in member');
  return { me, partner, space };
}

const STICKER_LABEL = new Map(STICKERS.map((s) => [s.id, s.label]));
export const labels: Labels = { sticker: (id) => STICKER_LABEL.get(id), tap: tapLabel };

/** Make sure a small collection has been read once. Inside the thread it already has; the home widget opens cold. */
export async function warm(coll: string): Promise<void> {
  if (db.isLoading(coll)) await db.load(coll);
}

/** Fire-and-forget work: a failure is logged, never silently lost and never an unhandled rejection. */
export function background(what: string, work: Promise<unknown>): void {
  work.catch((error: unknown) => console.warn(`us-chat: ${what} did not finish`, error));
}
