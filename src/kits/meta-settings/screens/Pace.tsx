import type { ReactElement } from 'react';
import { PacePicker } from '@/core/days';
import { InfoNote } from '../sections/rows';
import { str } from '../strings';
import { LockerPage } from './LockerPage';

export default function Pace(): ReactElement {
  return <LockerPage title={str('pace.title')}><PacePicker /><InfoNote>{str('pace.note')}</InfoNote></LockerPage>;
}
