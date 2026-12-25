import type { JSX, ReactNode } from 'react';
import type { Envelope, EnvelopeLook, MemberId } from './types';
export interface OpenEnvelopeSheetProps<T> {
  collection: string; envelope: Envelope<T> | undefined; look: EnvelopeLook;
  open: boolean; onClose(): void;
  renderBody(body: T, from: MemberId): ReactNode;
  onOpened?(r: { told: boolean }): void;
}
export function OpenEnvelopeSheet<T>(_p: OpenEnvelopeSheetProps<T>): JSX.Element { return <div />; }
