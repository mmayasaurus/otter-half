import { useState } from 'react';

/** A number that goes up each time `open` turns true: a key for "start afresh", which leaves the closing alone. */
export function useOpening(open: boolean): number {
  const [seen, setSeen] = useState({ open, n: 0 });
  if (seen.open !== open) {
    const next = { open, n: open ? seen.n + 1 : seen.n };
    setSeen(next);
    return next.n;
  }
  return seen.n;
}
