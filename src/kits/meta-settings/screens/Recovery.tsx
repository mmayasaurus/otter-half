import type { ReactElement } from 'react';
import { RecoveryPanel } from '../recovery/RecoveryPanel';
import { str } from '../strings';
import { LockerPage } from './LockerPage';

export default function Recovery(): ReactElement {
  return <LockerPage title={str('recovery.title')}><RecoveryPanel /></LockerPage>;
}
