import { useCallback, useEffect, useState } from 'react';
import type { ContentIndex, Id } from '@/kits/rpg-engine';
import { ContentError, registry as appRegistry, type MissingReason, type Registry } from './registry';

export interface ContentState {
  index: ContentIndex | null;
  status: 'loading' | 'ready' | 'missing';
  /** Set only when `status` is 'missing'. */
  reason?: MissingReason;
  /** Which chapter ids could not be loaded; empty when the core itself could not. */
  missing?: Id[];
  /** Clears what failed and tries again. */
  retry(): void;
}

type Settled = Omit<ContentState, 'retry'> & { key: string; attempt: number };

/**
 * Core plus the given chapters as one index. Pass `undefined` for the core alone.
 * An equal list in a new array does not reload.
 */
export function useContent(chapterIds?: readonly Id[], registry: Registry = appRegistry): ContentState {
  const key = [...new Set(chapterIds ?? [])].sort().join(' ');
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled | null>(null);

  useEffect(() => {
    let live = true;
    const ids = key === '' ? [] : key.split(' ');
    const settle = (s: Omit<Settled, 'key' | 'attempt'>) => {
      if (live) setSettled({ ...s, key, attempt });
    };
    registry.loadIndex(ids).then(
      (index) => settle({ index, status: 'ready' }),
      async (e: unknown) => {
        const { missing, reason } = await registry.findMissing(ids);
        settle({ index: null, status: 'missing', missing, reason: reason ?? (e instanceof ContentError ? e.reason : 'bad-pack') });
      },
    );
    return () => {
      live = false;
    };
  }, [key, attempt, registry]);

  const retry = useCallback(() => {
    registry.forget(key === '' ? [] : key.split(' '));
    setAttempt((n) => n + 1);
  }, [key, registry]);

  if (!settled || settled.key !== key || settled.attempt !== attempt) return { index: null, status: 'loading', retry };
  const { index, status, reason, missing } = settled;
  return status === 'missing' ? { index, status, reason, missing, retry } : { index, status, retry };
}
