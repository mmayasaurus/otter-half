// Dictionary and pool loading, in one place, so nothing ever spins without a word of explanation.
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { Button, EmptyState } from '@/core/ui';
import { useDictionary, type Dictionary } from '@/kits/word-kit';
import { PuzzleShimmer, type PuzzleHandle } from '@/kits/word-duo-kit';
import { useSettled } from '../hooks/useSettled';
import type { BoardPayload } from '../logic/types';

export function Gate({ handle, children }: { handle?: PuzzleHandle<BoardPayload>; children: (dict: Dictionary, board: BoardPayload | null) => ReactNode }) {
  const { dict, status, retry } = useDictionary();
  const nav = useNav();
  if (!dict) {
    if (status !== 'error') return <div><PuzzleShimmer /><p className="mt-2 text-center text-ink-2">Unpacking the dictionary…</p></div>;
    return <EmptyState icon="📖" title="The dictionary didn't load" body="It is needed once, then it stays on this phone." action={<Button onClick={retry}>Try again</Button>} />;
  }
  if (!handle || handle.puzzle) return <>{children(dict, handle?.puzzle?.payload ?? null)}</>;
  if (handle.status === 'offline') {
    return (
      <EmptyState
        icon="🌫️" title="This pool hasn't reached your phone yet" body="Reconnect to fetch it."
        action={<div className="flex flex-wrap justify-center gap-2"><Button onClick={handle.retry}>Try again</Button><Button variant="secondary" onClick={() => nav.go('/practice')}>Practise instead</Button></div>}
      />
    );
  }
  if (handle.status === 'error') return <EmptyState icon="🪣" title="The pool wouldn't fill" body="Something went wrong while laying out the letters." action={<Button onClick={handle.retry}>Try again</Button>} />;
  return <PuzzleShimmer />;
}

export function Drained() {
  const nav = useNav();
  const settled = useSettled(true);
  if (!settled) return <PuzzleShimmer />;
  return <EmptyState icon="🏜️" title="That pool has drained away" body="It may have been from another tide." action={<Button onClick={() => nav.go('/', { replace: true })}>Back to the shore</Button>} />;
}
