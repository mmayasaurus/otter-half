import type { ReactElement } from 'react';
import { useNames } from '@/core/copy';
import { TogetherDays } from '@/core/days';
import { useConnection, useMe, usePartner, useSpace } from '@/core/sdk';
import { TextField } from '@/core/ui';
import { useRouteThere } from '../platform/routes';
import { longDate } from '../platform/time';
import { LinkRow, RowText, SettingsGroup } from '../sections/rows';
import { str } from '../strings';
import { renameRaft } from '../runtime/rename';
import { LockerPage } from './LockerPage';
import { SaveNote } from './SaveNote';
import { useAutoSave } from './useAutoSave';

const RAFT_NAME_MAX = 24;

export default function Raft(): ReactElement | null {
  const me = useMe();
  const partner = usePartner();
  const space = useSpace();
  const { raft } = useNames();
  const field = useAutoSave(space?.name ?? '', RAFT_NAME_MAX, renameRaft);
  const invite = useRouteThere('/welcome/invite') ? '/welcome/invite' : '/invite';
  const { online } = useConnection();
  const days = useRouteThere('/almanac/days');
  const numbers = useRouteThere('/logbook/numbers');
  if (!me || !space) return null;
  return (
    <LockerPage title={str('raft.title')} subtitle={raft}>
      <TextField
        label={str('raft.name')} value={field.draft} onChange={field.setDraft} onBlur={field.flush} onSubmit={field.flush} autoComplete="off"
        readOnly={!online} hint={str(online ? 'raft.name.hint' : 'offline.needs')} error={field.why ? str(`raft.name.${field.why}`) : undefined}
      />
      <SaveNote state={field.state} />
      <SettingsGroup>
        <RowText>{partner ? str('raft.since', { date: longDate(Math.max(me.joinedAt, partner.joinedAt)) }) : str('raft.waiting')}</RowText>
        {!partner && <LinkRow label={str('raft.invite')} link={invite} icon="🦦" />}
      </SettingsGroup>
      <div className="mt-6 flex justify-center"><TogetherDays size="sm" /></div>
      {(days || numbers) && (
        <SettingsGroup>
          {days && <LinkRow label={str('raft.days')} link="/almanac/days" icon="📅" />}
          {numbers && <LinkRow label={str('raft.numbers')} link="/logbook/numbers" icon="📖" />}
        </SettingsGroup>
      )}
    </LockerPage>
  );
}
