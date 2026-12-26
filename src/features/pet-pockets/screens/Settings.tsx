// Quiet water and the drawer (spec 3.8). The partner's phone reads the quiet flag only to skip a notification.
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { db, now, useMe, usePartner } from '@/core/sdk';
import { day } from '@/core/services';
import { Button, Card, ListRow, Screen, Section, SegmentedControl, Switch, confirmDialog, formatTime, toast } from '@/core/ui';
import { useCoveSettings } from '@/kits/pet-cove-kit';
import { emptyDrawer } from '../act/keep';
import { S } from '../content/strings';
import { C, useNowUntil, usePrefsOf } from '../data';
import { isQuiet } from '../logic/chirps';
import type { PrefsDoc } from '../types';

type Quiet = 'off' | 'hour' | 'tomorrow' | 'open';
const FOREVER = Number.MAX_SAFE_INTEGER;
const HOUR = 3_600_000;
const quietly = (e: unknown): void => console.warn('pet-pockets: settings', e);

export function SettingsScreen(): ReactNode {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const [cove, patchCove] = useCoveSettings();
  const until = usePrefsOf(me.id)?.quietUntil ?? null;
  const time = useNowUntil(until !== null && until < FOREVER ? until : null);
  const on = isQuiet(until, time);
  const midnight = day.endOf(day.today());
  const value: Quiet = !on || until === null ? 'off' : until === FOREVER ? 'open' : until === midnight ? 'tomorrow' : 'hour';
  const choose = (next: Quiet): void => {
    const quietUntil = { off: null, hour: now() + HOUR, tomorrow: midnight, open: FOREVER }[next];
    db.merge<PrefsDoc>(C.prefs, me.id, { quietUntil }).catch(quietly);
  };
  const empty = async (): Promise<void> => {
    if (!(await confirmDialog({ title: S.settings.emptyTitle, body: S.settings.emptyBody, confirmLabel: S.settings.emptyYes, danger: true }))) return;
    await emptyDrawer();
    toast(S.settings.emptied);
  };
  const options = (['off', 'hour', 'tomorrow', 'open'] as const).map((v) => ({ value: v, label: S.settings.quietOptions[v] }));
  return (
    <Screen title={S.settings.title}>
      <Section title={S.settings.quiet} description={S.settings.quietBody(partner?.name ?? S.aPartner)}>
        <Card padded="sm">
          <SegmentedControl label={S.settings.quiet} size="sm" className="pk-quiet" options={options} value={value} onChange={choose} />
          {(value === 'hour' || value === 'tomorrow') && until !== null && <p className="mt-2 text-sm text-ink-2">{S.settings.quietUntil(formatTime(until))}</p>}
        </Card>
      </Section>
      <Section>
        <Card padded={false}>
          <div className="px-4 py-1"><Switch label={S.settings.mute} description={S.settings.muteBody} value={cove.quietCalls} onChange={(v) => { patchCove({ quietCalls: v }).catch(quietly); }} /></div>
        </Card>
        <Card padded={false} className="mt-3"><ListRow leading="🎶" title={S.settings.meanings} subtitle={S.settings.meaningsSub} onClick={() => nav.go('/meanings')} /></Card>
      </Section>
      <Section title={S.settings.drawer} description={S.settings.emptyBody}>
        <Button variant="danger" onClick={() => { empty().catch(quietly); }}>{S.settings.empty}</Button>
      </Section>
    </Screen>
  );
}
