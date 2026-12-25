import type { JSX, ReactNode } from 'react';
import type { Vote } from './types';
export interface SwipeStackProps<T> {
  cards: T[]; keyOf(c: T): string; renderCard(c: T): ReactNode;
  onVote(c: T, v: Vote): void; onEmpty?(): void;
  onUndo?(c: T): void;
  allowLater?: boolean;
  labels?: { yes?: string; no?: string; later?: string };
  describe?(c: T): string;
  emptyState?: ReactNode;
}
export function SwipeStack<T>(_p: SwipeStackProps<T>): JSX.Element { return <div />; }
