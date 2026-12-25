// Who is signed in, for service code that runs outside React.
import { session } from '@/core/sdk';
import type { Member, Space } from '@/core/sdk';

/** The signed-in member. Services are only called from inside the signed-in app, so this is always set there. */
export function me(): Member {
  const current = session.get().me;
  if (!current) throw new Error('Platform services need a signed-in session');
  return current;
}

/** The other partner; null until they have joined. */
export function partner(): Member | null {
  return session.get().partner;
}

export function space(): Space | null {
  return session.get().space;
}

/** The signed-in member, or null when nobody is signed in (for background work that must not throw). */
export function meOrNull(): Member | null {
  return session.get().me;
}

/** A member's display name, if that member is in the Raft. */
export function nameOf(memberId: string): string | null {
  const s = session.get();
  if (s.me?.id === memberId) return s.me.name;
  if (s.partner?.id === memberId) return s.partner.name;
  return s.space?.members.find((m) => m.id === memberId)?.name ?? null;
}
