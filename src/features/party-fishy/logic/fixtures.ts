// Facts for unit tests only.
import type { FactSnap } from './types';

export const fact = (over: Partial<FactSnap> = {}): FactSnap => ({
  id: 'fsh-9001', text: 'A quiet harbour cat once ran the whole ____.', answer: 'lighthouse', decoys: ['fish market', 'ticket office', 'sail loft'],
  payoff: 'It also kept the logbook.', style: 'lower', kind: 'word', difficulty: 2, category: 'animals', ...over,
});
