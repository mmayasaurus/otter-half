// One concept at a time: Shells, Pearls and Bond are each explained once per member, in one sentence.
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { useMine } from './hooks';
import { t } from './strings';
import type { Concept, ConceptIntro } from './types';

const SEEN_AFTER_MS = 1500;

export function useConceptIntro(c: Concept): ConceptIntro {
  const { mine, loading, patch } = useMine();
  const due = !loading && !mine.seen?.[c];
  const done = useCallback(() => {
    if (due) void patch({ seen: { [c]: true } });
  }, [due, c, patch]);
  return { due, line: t(`concept.${c}`), done };
}

/** The sentence, the first time only. It stays for as long as this screen does, then never comes back. */
export function ConceptLine({ concept }: { concept: Concept }): ReactElement | null {
  const { due, line, done } = useConceptIntro(concept);
  const [shown, setShown] = useState(false);
  if (due && !shown) setShown(true);
  useEffect(() => {
    if (!due) return;
    const timer = setTimeout(done, SEEN_AFTER_MS);
    return () => clearTimeout(timer);
  }, [due, done]);
  if (!shown) return null;
  return <p className="text-center text-[0.95rem] font-semibold text-ink-2" data-concept={concept}>{line}</p>;
}
