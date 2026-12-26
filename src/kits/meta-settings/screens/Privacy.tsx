import type { ReactElement } from 'react';
import { useNames } from '@/core/copy';
import { MutualSwitchRow } from '../consent/MutualSwitchRow';
import { listMutualSwitches } from '../consent/store';
import { TOPICS } from '../privacy/levels';
import { ShareLevelPicker } from '../privacy/ShareLevelPicker';
import { InfoNote, LinkRow, SettingsGroup } from '../sections/rows';
import { str } from '../strings';
import { LockerPage } from './LockerPage';

export default function Privacy(): ReactElement {
  const { partner } = useNames();
  return (
    <LockerPage title={str('privacy.title')}>
      <SettingsGroup><LinkRow label={str('privacy.map', { partner })} link="/settings/privacy/map" icon="🗺️" /></SettingsGroup>
      <SettingsGroup title={str('privacy.levels')}>
        {TOPICS.map((topic) => <ShareLevelPicker key={topic} topic={topic} />)}
      </SettingsGroup>
      <SettingsGroup title={str('privacy.switches')} note={partner === null ? str('switch.solo') : undefined}>
        {listMutualSwitches().map((s) => <MutualSwitchRow key={s.id} id={s.id} title={s.title} blurb={s.blurb} quietAlone />)}
      </SettingsGroup>
      <SettingsGroup><LinkRow label={str('privacy.discreet')} link="/settings/notifications" icon="🔔" /></SettingsGroup>
      <InfoNote tone="calm">{str('privacy.none')}</InfoNote>
    </LockerPage>
  );
}
