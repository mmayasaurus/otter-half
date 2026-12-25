// Who "me" is, for hooks and for plain functions (spec 3.0).
import { useMemo } from 'react';
import { session, useMe, usePartner, type Member } from '@/core/sdk';
import { memberTag } from './ids';
import { DEV } from './platform';

export interface People {
  me: Member;
  partner: Member | null;
  /** memberTag(me.id) */
  tag: string;
}

let primed = false;

/** Both people, for hooks and components. Using it primes the plain functions. */
export function usePeople(): People {
  const me = useMe();
  const partner = usePartner();
  primed = true;
  return useMemo(() => ({ me, partner, tag: memberTag(me.id, partner?.id) }), [me, partner]);
}

/**
 * Both people, for plain functions. Before any kit hook has mounted this throws in development and answers null
 * in production; it is also null while signed out. Callers do nothing on null.
 */
export function people(): People | null {
  if (!primed) {
    if (DEV) throw new Error('us-common-kit: call useUs() first');
    return null;
  }
  const { me, partner } = session.get();
  return me ? { me, partner, tag: memberTag(me.id, partner?.id) } : null;
}
