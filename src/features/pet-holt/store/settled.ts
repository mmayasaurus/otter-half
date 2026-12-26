// "Empty" and "not here yet" look the same in a cache: this tells them apart.
import { useEffect, useState } from 'react';
import { db } from '@/core/sdk';

/** True once a collection has been read from the server, or from the cache alone when there is no signal. */
export function useSettled(coll: string): boolean {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    let alive = true;
    const done = () => { if (alive) setSettled(true); };
    void db.load(coll).then(done, (error: unknown) => { console.warn(`[pet-holt] ${coll} is not readable yet`, error); done(); });
    return () => { alive = false; };
  }, [coll]);
  return settled;
}
