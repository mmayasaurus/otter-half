// A second tap of a quick double tap lands on whatever took the button's place. Give it nothing to land on.
import { useEffect, useState } from 'react';

const SETTLE_MS = 600;
/** False for a moment after the screen has appeared, then true. `hold: false` skips the moment. */
export function useSettled(hold = true): boolean {
  const [settled, setSettled] = useState(!hold);
  useEffect(() => {
    const t = setTimeout(() => setSettled(true), SETTLE_MS);
    return () => clearTimeout(t);
  }, []);
  return settled;
}
