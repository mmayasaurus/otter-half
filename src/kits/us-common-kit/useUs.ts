// useUs(): call it once in every us- feature root (spec 3.0).
import { useMemo } from 'react';
import { useToday } from '@/core/services';
import { usePeople } from './ctx';
import { useHousekeeping, useQuietMirror } from './housekeeping';
import { useTogetherProfile } from './profile';
import type { UsContext } from './types';

/** Who we are, the shared profile and today. Primes the plain functions and runs the daily housekeeping. */
export function useUs(): UsContext {
  const p = usePeople();
  const [profile] = useTogetherProfile();
  const today = useToday();
  useHousekeeping(p, today, profile.togetherSince);
  useQuietMirror(p.me.id, profile.places[p.me.id] != null);
  return useMemo(() => ({ me: p.me, partner: p.partner, profile, today }), [p, profile, today]);
}
