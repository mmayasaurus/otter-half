import type { ReactElement } from 'react';
import { WhatTheySeeMap } from '../privacy/WhatTheySeeMap';
import { str } from '../strings';
import { LockerPage } from './LockerPage';

export default function PrivacyMap(): ReactElement {
  return <LockerPage title={str('map.title')}><WhatTheySeeMap /></LockerPage>;
}
