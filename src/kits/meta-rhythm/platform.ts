// The one file of the kit's logic that touches the synced data layer. Everything else goes through here.
import { ApiError, ConflictError, OfflineError, channel, db, now, session } from '@/core/sdk';
import type { BatchOp, Channel, Doc, Session } from '@/core/sdk';
import { PAW_CHANNEL, RHYTHM } from './config';
import type { MemberId } from './types';

export { ApiError, ConflictError, OfflineError, db };
export type { BatchOp, Doc };

/** Server-synchronised epoch milliseconds. */
export const serverNow = (): number => now();

/** Who is on the Raft, seen from this phone. Null while nobody is signed in. */
export interface Crew {
  raftId: string;
  me: MemberId;
  partner: MemberId | null;
  /** One or two ids, in the same order on both phones. */
  members: readonly MemberId[];
  createdAt: number;
  myName: string;
  partnerName: string | null;
}

let crewFor: Session | null = null;
let crewValue: Crew | null = null;

/** The current crew; the same object until the session changes. */
export function crew(): Crew | null {
  const s = session.get();
  if (s === crewFor) return crewValue;
  crewFor = s;
  if (s.status !== 'ready' || !s.me || !s.space) return (crewValue = null);
  const partner = s.partner?.id ?? null;
  const members = [s.me.id, ...(partner ? [partner] : [])].sort();
  crewValue = {
    raftId: s.space.id, me: s.me.id, partner, members, createdAt: s.space.createdAt,
    myName: s.me.name, partnerName: s.partner?.name ?? null,
  };
  return crewValue;
}

export const onSession = (cb: () => void): (() => void) => session.subscribe(cb);

/** Read whole collections: the local cache, then the server when there is one. Never rejects. */
export const loadAll = (colls: readonly string[]): Promise<unknown> => Promise.allSettled(colls.map((coll) => db.load(coll)));

/** Wait for `work`, but not for long: offline the caller carries on with the local cache. */
export async function atMost(work: Promise<unknown>, limitMs: number = RHYTHM.loadLimitMs): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, limitMs);
  });
  await Promise.race([work, limit]);
  clearTimeout(timer);
}

export type PawSignal = { t: 'down' } | { t: 'up' };
export const pawChannel = (): Channel<PawSignal> => channel<PawSignal>(PAW_CHANNEL);
