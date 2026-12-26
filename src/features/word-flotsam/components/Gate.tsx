// Loading and failing, in one place, so nothing ever spins without a word of explanation.
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { Button, EmptyState } from '@/core/ui';
import { useDictionary, type Dictionary } from '@/kits/word-kit';
import { PuzzleShimmer, type PuzzleHandle } from '@/kits/word-duo-kit';
import { useSettled } from '../hooks/useSettled';

/** Waits for the dictionary. */
export function Words({ children }: { children: (dict: Dictionary) => ReactNode }) {
  const { dict, status, retry } = useDictionary();
  if (dict) return <>{children(dict)}</>;
  if (status !== 'error') return <div role="status"><PuzzleShimmer /><p className="mt-2 text-center text-ink-2">Unpacking the dictionary…</p></div>;
  return <EmptyState icon="📖" title="The dictionary didn't wash in" body="It is needed once, then it stays on this phone." action={<Button onClick={retry}>Try again</Button>} />;
}

/** Waits for the stored letters of a shared round. */
export function Letters<T>({ handle, children }: { handle: PuzzleHandle<T>; children: (payload: T) => ReactNode }) {
  const nav = useNav();
  if (handle.puzzle) return <>{children(handle.puzzle.payload)}</>;
  if (handle.status === 'offline') {
    return (
      <EmptyState
        icon="🌫️" title="This rack hasn't reached your phone yet" body="Reconnect to fetch it."
        action={<div className="flex flex-wrap justify-center gap-2"><Button onClick={() => nav.go('/solo')}>Solo run instead</Button><Button variant="secondary" onClick={handle.retry}>Try again</Button></div>}
      />
    );
  }
  if (handle.status === 'error') return <EmptyState icon="🪣" title="That rack wouldn't wash ashore" body="Something went wrong while the letters came in." action={<Button onClick={handle.retry}>Try again</Button>} />;
  return <PuzzleShimmer />;
}

/** A round nobody knows. It gets a moment first: it may still be on its way to this phone. */
export function Vanished() {
  const nav = useNav();
  const settled = useSettled(true);
  if (!settled) return <PuzzleShimmer />;
  return <EmptyState icon="🌊" title="The tide took that one back" body="It may have been from another day." action={<Button onClick={() => nav.go('/', { replace: true })}>Back to the shore</Button>} />;
}

export function Knot({ onRetry }: { onRetry(): void }) {
  return <EmptyState icon="🪢" title="The knot slipped" body="Everything you found is safe on this phone, but sealing it did not work." action={<Button onClick={onRetry}>Seal it again</Button>} />;
}
