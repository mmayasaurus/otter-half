import type { ReactElement } from 'react';
import { usePartner } from '@/core/sdk';
import { ExportCard } from '../data/ExportCard';
import { PuttingAway } from '../data/PuttingAway';
import { StorageHealth } from '../data/StorageHealth';
import { useRaftLife } from '../data/life';
import { ActionRow, SettingsGroup } from '../sections/rows';
import { go } from '@/core/nav';
import { str } from '../strings';
import { LockerPage } from './LockerPage';

export default function Data(): ReactElement {
  const life = useRaftLife();
  const paired = usePartner() !== null;
  return (
    <LockerPage title={str('data.title')}>
      <StorageHealth />
      <SettingsGroup title={str('export.title')}><ExportCard /></SettingsGroup>
      {life.state === 'winding-down' && paired
        ? <PuttingAway life={life} />
        : <SettingsGroup><ActionRow label={str('leave.row')} tone="calm-danger" onPress={() => go('/settings/data/leave')} /></SettingsGroup>}
    </LockerPage>
  );
}
