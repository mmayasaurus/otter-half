import { useEffect, useState } from 'react';
import { db } from '@/core/sdk';

/** True once these collections hold what the server has (or, offline, what this phone has). */
export function useSynced(...colls: string[]): boolean {
  const key = colls.join('|');
  const [ready, setReady] = useState('');
  useEffect(() => {
    let gone = false;
    void Promise.all(key.split('|').map((c) => db.load(c).catch(() => undefined))).then(() => {
      if (!gone) setReady(key);
    });
    return () => {
      gone = true;
    };
  }, [key]);
  return ready === key;
}
