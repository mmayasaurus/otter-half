import type { JSX, ReactNode } from 'react';
import type { MemberId, PairState, SealedPair } from './types';
export interface SealedPairViewProps<T> {
  state: PairState<T>;
  renderBody(body: T, by: MemberId): ReactNode;
  actions?: Pick<SealedPair<T>, 'sendMineNow' | 'unsend' | 'removeMine' | 'markSeen'>;
  onEdit?(): void;
  onWave?(): void;
  onRevealed?(): void;
  allowSendNow?: boolean;
  quiet?: boolean;
  labels?: { waiting?: string; sendNow?: string; open?: string };
}
export function SealedPairView<T>(_p: SealedPairViewProps<T>): JSX.Element { return <div />; }
