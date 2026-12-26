import { useEffect, useState } from 'react';
import { db } from '@/core/sdk';

/** True once the server (or, offline, the cache) has answered for a collection: tells "not here yet" from "not there". */
export function useLoaded(coll: string): boolean {
  const [done, setDone] = useState(false);
  useEffect(() => {
    let alive = true;
    const settle = (): void => { if (alive) setDone(true); };
    db.load(coll).then(settle, settle);
    return () => { alive = false; };
  }, [coll]);
  return done;
}
