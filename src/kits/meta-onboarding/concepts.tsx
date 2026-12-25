import type { ReactElement } from 'react';
import type { Concept, ConceptIntro } from './types';

export function useConceptIntro(_c: Concept): ConceptIntro {
  return { due: false, line: '', done: () => {} };
}
export function ConceptLine(_p: { concept: Concept }): ReactElement | null {
  return null;
}
