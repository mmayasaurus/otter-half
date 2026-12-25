// The two display names. This is the only file in the kit that touches the platform identity hook.
import { useMemo } from 'react';
import { useSession } from '@/core/sdk';
import type { Names } from './types';

const FALLBACK_ME = 'friend';
const FALLBACK_RAFT = 'the Raft';

/**
 * Names from a member list, as a pure function. `me` is "friend" when my name is empty; `partner` is
 * null when nobody else has joined or their name is empty; `raft` is "the Raft" when it has no name.
 */
export function namesFrom(
  members: readonly { id: string; name: string }[],
  myId: string,
  raftName?: string,
): Names {
  const mine = members.find((member) => member.id === myId);
  const other = members.find((member) => member.id !== myId);
  const me = mine?.name.trim() || FALLBACK_ME;
  const partner = other?.name.trim() || null;
  const raft = raftName?.trim() || FALLBACK_RAFT;
  return { me, partner, raft };
}

/**
 * My name, my partner's name (null during solo float) and the Raft's name. Safe on any screen: before
 * a session is ready it returns `{ me: 'friend', partner: null, raft: 'the Raft' }`.
 */
export function useNames(): Names {
  const { space, me, partner } = useSession();
  const myId = me?.id ?? '';
  const myName = me?.name ?? '';
  const partnerId = partner?.id ?? '';
  const partnerName = partner?.name ?? '';
  const raftName = space?.name ?? '';
  return useMemo(() => {
    const members = [{ id: myId, name: myName }];
    if (partnerId !== '' && partnerId !== myId) members.push({ id: partnerId, name: partnerName });
    return namesFrom(members, myId, raftName);
  }, [myId, myName, partnerId, partnerName, raftName]);
}
