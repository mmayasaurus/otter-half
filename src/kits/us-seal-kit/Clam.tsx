import type { JSX } from 'react';
export type ClamState = 'dim' | 'sealed' | 'ajar' | 'open';
export interface ClamProps { color: string; state: ClamState; teaser?: string; size?: number; label: string }
export function Clam(_p: ClamProps): JSX.Element { return <div />; }
