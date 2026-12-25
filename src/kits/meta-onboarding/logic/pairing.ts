// Pair state is derived, never stored (spec 4.4).
import type { PairState } from '../types';
import type { RaftInfo, RaftMember } from '../ports';

export function secondMember(raft: RaftInfo): RaftMember | undefined {
  return raft.members.find((m) => m.id !== raft.firstAboard);
}
export function meIn(raft: RaftInfo): RaftMember {
  return raft.members.find((m) => m.id === raft.me) ?? raft.members[0];
}
export function partnerIn(raft: RaftInfo | null | undefined): RaftMember | undefined {
  return raft?.members.find((m) => m.id !== raft.me);
}

export function pairStateOf(raft: RaftInfo | null | undefined): PairState {
  if (!raft) return 'no-raft';
  const second = secondMember(raft);
  if (raft.members.length < 2 || !second) return 'solo-float';
  return raft.confirmedMemberId === second.id ? 'paired' : 'awaiting-confirm';
}
export function askMe(raft: RaftInfo | null | undefined): boolean {
  return pairStateOf(raft) === 'awaiting-confirm' && raft?.me === raft?.firstAboard;
}
