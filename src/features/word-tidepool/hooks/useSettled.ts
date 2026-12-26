// "It is not there" is only true once the server has had a chance to answer. Right after a cold start the local copy
// may be behind: a set that is brand new, or a pool I sealed seconds ago, is still on its way.
import { useEffect, useState } from 'react';
import { useConnection } from '@/core/sdk';

const QUIET_MS = 1200;
const AT_MOST_MS = 8000;

/** True once `missing` has held while nothing was coming in any more. Offline that is after a moment, too. */
export function useSettled(missing: boolean): boolean {
  const { syncing } = useConnection();
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!missing) {
      setHeld(false);
      return;
    }
    const timer = setTimeout(() => setHeld(true), syncing ? AT_MOST_MS : QUIET_MS);
    return () => clearTimeout(timer);
  }, [missing, syncing]);
  return missing && held;
}
