import type { ReactElement } from 'react';
import { NotifyPrefsPanel } from '@/core/notify';
import { ShellBlocks, useShellBlocks } from '@/core/registry';
import { usePhonePush } from '../platform/push';
import { deviceKindFromUA } from '../recovery/device';
import { InfoNote } from '../sections/rows';
import { str } from '../strings';
import { LockerPage } from './LockerPage';

/** Where a denied permission is given back (spec 6.6). */
function settingsPath(): string {
  const kind = deviceKindFromUA(navigator.userAgent, navigator.maxTouchPoints);
  if (kind === 'iphone' || kind === 'ipad') return str('notif.path.ios');
  if (kind === 'computer') return str('notif.path.computer');
  return str(window.matchMedia('(display-mode: standalone)').matches ? 'notif.path.android' : 'notif.path.chrome');
}

/** Stands in while no kit fills 'meta-settings.push': says how things are on this phone and claims nothing else. */
function PhoneCard(): ReactElement | null {
  const state = usePhonePush();
  if (state === 'unknown') return null;
  return (
    <section className="rounded-card border border-line bg-surface p-4">
      <h2 className="mb-1 text-lg">{str('notif.thisPhone')}</h2>
      <p>{str(`notif.is.${state}`)}</p>
      {state === 'denied' && <p className="mt-1 text-sm text-ink-2">{settingsPath()}</p>}
    </section>
  );
}

export default function Notifications(): ReactElement {
  const filled = useShellBlocks('meta-settings.push').length > 0;
  return (
    <LockerPage title={str('notif.title')}>
      {filled ? <ShellBlocks slot="meta-settings.push" /> : <PhoneCard />}
      <h2 className="mb-2 mt-6 px-1 text-lg">{str('notif.what')}</h2>
      <NotifyPrefsPanel />
      <InfoNote>{str('notif.note')}</InfoNote>
    </LockerPage>
  );
}
