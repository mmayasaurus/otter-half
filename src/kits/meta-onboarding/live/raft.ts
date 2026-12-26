// Pure: the SDK's session and this kit's journey documents → RaftInfo.
import type { Session, Space } from '@/core/sdk';
import type { ConfirmDoc, JourneyDoc } from '../docs';
import type { RaftInfo } from '../ports';

export interface JourneyFacts { loading: boolean; journey?: JourneyDoc; confirm?: ConfirmDoc }

/**
 * The server cannot hold a member back until the first one agrees, so everybody who joins is aboard. The "yes"
 * lives in journey/confirm and only matters on a Raft that was started through Launch Day; on any other Raft
 * with two members (and while the documents are still being read) nobody is asked anything.
 */
export function toRaftInfo(space: Space, me: string, facts: JourneyFacts): RaftInfo {
  const launched = !facts.loading && facts.journey?.launched === true;
  const members = space.members.toSorted((a, b) => a.joinedAt - b.joinedAt);
  const second = members[1]?.id;
  const confirmed = launched ? (facts.confirm?.memberId === second ? second : undefined) : second;
  return {
    id: space.id, name: space.name, createdAt: space.createdAt, me, launched,
    members: members.map(({ id, name, color, otter }) => ({ id, name, color, otter })),
    firstAboard: members[0]?.id ?? me,
    ...(confirmed ? { confirmedMemberId: confirmed } : null),
  };
}

/** Undefined while loading or while a Raft is being swapped for a fresh one; null when signed out. */
export function raftOf(session: Session, facts: JourneyFacts, busy: boolean): RaftInfo | null | undefined {
  if (busy || session.status === 'loading') return undefined;
  if (session.status !== 'ready' || !session.space || !session.me) return null;
  return toRaftInfo(session.space, session.me.id, facts);
}

/** Aboard, but the first member has not said yes. */
export const isOnTrial = (raft: RaftInfo): boolean =>
  raft.launched && raft.me !== raft.firstAboard && raft.confirmedMemberId !== raft.me;

/**
 * Set ashore: aboard on trial, and then the server did not know this phone any more. Whoever signs out themselves is
 * not; a phone signed out by an app that did not note who did it (no `endedBy`) counts as set ashore.
 */
export const isAshore = (session: Session, trial: string | null): boolean =>
  session.status === 'signed-out' && session.endedBy !== 'me' && Boolean(trial);

/**
 * What to remember on this phone about being on trial: the Raft, nothing, or (undefined) whatever is there already.
 * A signing-out phone loses its documents a moment before its session, so a missing journey says nothing.
 */
export const trialMark = (raft: RaftInfo, journey: JourneyDoc | undefined): string | null | undefined =>
  journey === undefined ? undefined : isOnTrial(raft) ? raft.id : null;
