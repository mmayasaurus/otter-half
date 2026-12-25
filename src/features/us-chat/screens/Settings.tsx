import type { ReactElement } from 'react';
import type { Member } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Card, Screen, Switch } from '@/core/ui';
import { t } from '../content/copy';
import { setPeek, setShareSeen, useMyCursor } from '../data/cursors';
import { SETTING } from '../data/live';

export function Settings({ me }: { me: Member }): ReactElement {
  const cursor = useMyCursor(me.id);
  const [typing, setTyping] = useMySetting<boolean>(SETTING.typing, true);
  const [tray, setTray] = useMySetting<boolean>(SETTING.tray, true);
  const [sounds, setSounds] = useMySetting<boolean>(SETTING.sounds, true);
  return (
    <Screen title="Chat settings">
      <div className="flex flex-col gap-4">
        <Card className="flex flex-col gap-1">
          <Switch label="Seen" description={t('settings.seen')} value={cursor.shareSeen} onChange={setShareSeen} />
          <Switch label="Typing dots" description={t('settings.typing')} value={typing} onChange={setTyping} />
          <Switch label="Message peek" description={t('settings.preview')} value={cursor.preview} onChange={setPeek} />
        </Card>
        <Card className="flex flex-col gap-1">
          <Switch label="Quick taps row" description={t('settings.tray')} value={tray} onChange={setTray} />
          <Switch label="Chat sounds" description={t('settings.sounds')} value={sounds} onChange={setSounds} />
        </Card>
        <p className="px-4 text-center text-sm text-ink-2">{t('settings.promise')}</p>
      </div>
    </Screen>
  );
}
