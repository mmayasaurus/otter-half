import { useMemo } from 'react';
import { useShoreline } from '@/kits/arcade-kit';
import { cleanDays } from '../logic/shoreline';
import type { ShoreDay } from '../logic/shoreline';

/** More days than anyone can have: the kit counts from the newest. */
const EVERY_DAY = 4000;

/** Every day you both dipped, oldest first. */
export function useShore(): ShoreDay[] {
  const days = useShoreline(EVERY_DAY);
  return useMemo(() => cleanDays(days), [days]);
}
