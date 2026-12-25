// "The Float" in the Locker (spec section 9).
import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { usePref } from '@/core/prefs';
import { Card, Switch, toast } from '@/core/ui';
import { HOME_PREF } from './config';
import { t } from './logic';
import { patchMe, useMeDoc } from './model/useMe';
import { port } from './port';
import { DockEditor } from './sheets/DockEditor';

export function HomeSettingsSection() {
  return port().useMe() ? <Settings /> : null;
}

const ROW = 'flex min-h-12 w-full items-center justify-between gap-3 text-left font-bold text-ink disabled:text-ink-3';

function Settings() {
  const { me } = useMeDoc();
  const [sound, setSound] = usePref<boolean>(HOME_PREF.touchSoundAnywhere, true);
  const [dim, setDim] = usePref<boolean>(HOME_PREF.dimWhenTucked, true);
  const [editing, setEditing] = useState(false);
  const away = Object.keys(me.dismissed).length;
  return (
    <section aria-labelledby="mh-settings">
      <h2 id="mh-settings" className="mb-2 font-display text-[1.2rem] font-semibold text-ink">{t('settings.title')}</h2>
      <Card className="flex flex-col gap-2">
        <Switch label={t('settings.nap')} description={t('settings.napHint')} value={me.napShare === true} onChange={(v) => patchMe({ napShare: v })} />
        <Switch label={t('settings.sound')} description={t('settings.soundHint')} value={sound} onChange={setSound} />
        <Switch label={t('settings.dim')} value={dim} onChange={setDim} />
        <button type="button" className={ROW} onClick={() => setEditing(true)}>{t('settings.dock')}<ChevronRight size={18} aria-hidden="true" className="shrink-0 text-ink-3" /></button>
        <button type="button" className={ROW} disabled={away === 0} onClick={() => {
          patchMe({ dismissed: null });
          toast(t('settings.restored'), { tone: 'good' });
        }}>{t('settings.restore')}</button>
      </Card>
      <DockEditor open={editing} onClose={() => setEditing(false)} />
    </section>
  );
}
