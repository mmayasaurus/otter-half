import { useState } from 'react';
import type { ReactNode } from 'react';
import { useConnection } from '@/core/sdk';
import { Button, Card, Screen, Section, Stack, confirmDialog, toast } from '@/core/ui';
import { deleteEverything, setTideDay, useTideDay } from '../store';
import type { Who } from '../store';
import { SORRY } from '../ui/ReplyTray';
import { TideDayPicker } from '../ui/TideDayPicker';

const NEEDS_LINE = 'This one needs a connection, so nothing is left behind.';
export default function Settings({ who }: { who: Who }): ReactNode {
  const { online } = useConnection();
  const mine = useTideDay(who.me.id);
  const theirs = useTideDay(who.partner?.id);
  const [busy, setBusy] = useState(false);
  const wipe = async (): Promise<void> => {
    if (!online) return void toast(NEEDS_LINE);
    if (!(await confirmDialog({ title: 'Delete everything?', body: 'Every page and every set you wrote here, on all your devices, shown or not. It can’t be fished back out.', confirmLabel: 'Delete everything', danger: true }))) return;
    setBusy(true);
    try {
      toast((await deleteEverything(who)) ? 'All gone. The water is clear.' : NEEDS_LINE);
    } catch (error) {
      console.warn('[pet-journal] delete all', error);
      toast(SORRY, { tone: 'warn' });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen title="Settings" subtitle="Reed Notes">
      <Stack gap={6}>
        <Section className="mt-0" title="Good Tides day">
          <Card><TideDayPicker allowNone value={mine.day} onChange={(d) => { setTideDay(who.me.id, d).catch(() => toast(SORRY, { tone: 'warn' })); }} theirs={theirs.day} partnerName={who.partner?.name} /></Card>
        </Section>
        <Section className="mt-0" title="Where your pages live">
          <Card variant="flat"><p className="text-ink-2">Pages travel through your Raft’s own storage so they reach your other devices. {who.partner ? `${who.partner.name}’s` : 'Your partner’s'} phone never receives a page you haven’t shown. They are not end-to-end encrypted, so whoever runs the app’s server could technically read them.</p></Card>
        </Section>
        <Card variant="flat"><p className="text-ink-2">Reed Notes is a notebook, not a diagnosis. If you are in danger, contact local emergency services or a crisis line.</p></Card>
        <Button variant="danger" block loading={busy} onClick={() => void wipe()}>Delete all my pages</Button>
      </Stack>
    </Screen>
  );
}
