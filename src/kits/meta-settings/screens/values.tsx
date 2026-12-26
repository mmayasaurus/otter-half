// The one-line current value of each built-in row.
import type { ReactElement } from 'react';
import { useNames } from '@/core/copy';
import { useMe, usePartner, useSpace } from '@/core/sdk';
import { PREF, usePref } from '@/core/prefs';
import { useAshore, usePace } from '@/core/days';
import { useQuietTide } from '@/core/notify';
import { useStorageHealth } from '../data/health';
import { clockTime, localDayOf, shortDate, weekdayOf } from '../platform/time';
import { APP_VERSION } from '../platform/version';
import { usePhonePush } from '../platform/push';
import { useLinkedOnce } from '../recovery/hooks';
import { useRaftKeyStatus } from '../recovery/key';
import type { SectionId } from '../sections/builtin';
import { str } from '../strings';

const You = () => <>{useNames().me}</>;

function Raft() {
  const { raft } = useNames();
  const me = useMe();
  const partner = usePartner();
  const space = useSpace();
  if (!partner || !me) return <>{str('index.raft.waiting', { raft })}</>;
  return <>{str('index.raft.since', { raft, date: shortDate(Math.max(me.joinedAt, partner.joinedAt, space?.createdAt ?? 0)) })}</>;
}

const Pace = () => <>{str(`pace.${usePace()[0]}`)}</>;

function Away() {
  const { until } = useAshore();
  return <>{until ? str('index.away.ashore', { date: weekdayOf(until) }) : str('index.away.aboard')}</>;
}

function Notifications() {
  const push = usePhonePush();
  const { until } = useQuietTide();
  if (until !== null) return <>{str('index.notifications.quiet', { time: clockTime(until) })}</>;
  if (push === 'unknown') return <></>;
  return <>{str(push === 'on' ? 'index.notifications.on' : 'index.notifications.off')}</>;
}

function Feel() {
  const [sound] = usePref<boolean>(PREF.sound, true);
  const [theme] = usePref<'system' | 'light' | 'dark'>(PREF.theme, 'system');
  return <>{str(sound ? 'index.feel.on' : 'index.feel.off', { theme: str(`feel.theme.${theme}`) })}</>;
}

const Privacy = () => <>{str('index.privacy.value', { partner: useNames().partner })}</>;

function Recovery() {
  const linked = useLinkedOnce();
  const { mine } = useRaftKeyStatus();
  return <>{str(mine ? 'index.recovery.key' : linked ? 'index.recovery.linked' : 'index.recovery.one')}</>;
}

function Data() {
  const { persisted, lastSyncAt } = useStorageHealth();
  if (lastSyncAt === null) return <>{str('index.data.never')}</>;
  const when = localDayOf(lastSyncAt) === localDayOf(Date.now()) ? clockTime(lastSyncAt) : shortDate(lastSyncAt);
  return <>{str(persisted ? 'index.data.protected' : 'index.data.plain', { when })}</>;
}

const About = () => <>{str('index.about.value', { version: APP_VERSION })}</>;

const VALUES: Partial<Record<SectionId, () => ReactElement>> = {
  you: You, raft: Raft, pace: Pace, away: Away, notifications: Notifications, feel: Feel, privacy: Privacy,
  recovery: Recovery, data: Data, about: About,
};

export default function Value({ of }: { of: SectionId }): ReactElement | null {
  const Found = VALUES[of];
  return Found ? <Found /> : null;
}
