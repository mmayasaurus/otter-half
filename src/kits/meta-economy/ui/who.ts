// Who is here, for components that may also be drawn without a session: the demo page, and the moment of signing out.
// (The SDK's useMe() and useSpace() throw then.)
import { useSession } from '@/core/sdk';
import type { Member } from '@/core/sdk';

export const useMeOrNull = (): Member | null => useSession().me;

/** Nobody has joined yet: Pearls, and anything that takes two, are not mentioned. */
export const useSolo = (): boolean => (useSession().space?.members.length ?? 1) < 2;
