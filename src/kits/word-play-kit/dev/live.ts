// What the demo page needs from the platform, in one place.
import { useSession } from '@/core/sdk';

export { db, now, useCollection } from '@/core/sdk';

export function useMySpace(): { signedIn: boolean } {
  return { signedIn: useSession().me !== null };
}
