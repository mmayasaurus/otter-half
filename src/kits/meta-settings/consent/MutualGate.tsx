import type { ReactElement, ReactNode } from 'react';
import type { MutualSwitchId } from '../types';
import { useMutualSwitch } from './store';

/** Children only while the switch is open for both. Closing it swaps to the fallback, even mid-screen. */
export function MutualGate({ id, children, fallback = null }: { id: MutualSwitchId; children: ReactNode; fallback?: ReactNode }): ReactElement {
  return <>{useMutualSwitch(id).active ? children : fallback}</>;
}
