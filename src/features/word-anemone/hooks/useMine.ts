// My own small document about a ring: Soundings taken, help asked for.
import { useCallback } from 'react';
import { now, useDoc, useMe } from '@/core/sdk';
import { ME_COLL, meId } from '../config';
import type { MeDoc } from '../types';
import { mergeMe, warn } from './report';

export function useMine(ringKey: string): { mine: MeDoc | null; tookSoundings: () => void } {
  const me = useMe();
  const { data, loading } = useDoc<MeDoc>(ME_COLL, meId(ringKey, me.id));
  const known = loading || data?.soundingsAt !== undefined;
  const tookSoundings = useCallback(() => {
    if (!known) void mergeMe(ringKey, { soundingsAt: now() }).catch(warn('the soundings badge was not noted'));
  }, [known, ringKey]);
  return { mine: data ?? null, tookSoundings };
}
