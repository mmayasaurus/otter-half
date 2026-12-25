import type { JSX } from 'react';
import type { Envelope, EnvelopeLook } from './types';
export interface EnvelopeCardProps { envelope: Envelope<unknown>; look: EnvelopeLook; size?: 'card' | 'row'; onOpen(): void; onPress?(): void }
export function EnvelopeCard(_p: EnvelopeCardProps): JSX.Element { return <div />; }
