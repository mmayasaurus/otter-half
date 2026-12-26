// Settings (spec 3.7). Defaults lean private.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useConnection } from '@/core/sdk';
import { Button, Card, Screen, Section, SegmentedControl, Stack, Switch, confirmDialog, toast } from '@/core/ui';
import { useShareDefault } from '@/kits/pet-cove-kit';
import { deleteAll, useListPad, useRoughStartsPrivate } from '../store';
import type { Who } from '../store';
import type { ShareLevel } from '../types';

const SORRY = "That didn't take. One more tap may do it.";

export default function Settings({ who }: { who: Who }): ReactNode {
  const nav = useNav();
  const { online } = useConnection();
  const [usual, setUsual] = useShareDefault('checkin');
  const [rough, setRough] = useRoughStartsPrivate();
  const [list, setList] = useListPad();
  const [busy, setBusy] = useState(false);
  const keep = (work: Promise<unknown>): void => void work.catch(() => toast(SORRY, { tone: 'warn' }));

  const wipe = async (): Promise<void> => {
    if (!online) return void toast('This one needs a connection, so nothing is left behind.');
    const ok = await confirmDialog({
      title: 'Delete all your Fluff-Ups?',
      body: who.partner ? `Every entry you ever made, and everything ${who.partner.name} can see of them. This can't be undone.` : "Every entry you ever made. This can't be undone.",
      confirmLabel: 'Delete everything', danger: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await deleteAll(who);
      toast('All clear. The water is still yours.');
      nav.go('/', { replace: true });
    } catch (error) {
      console.warn('[pet-checkin] delete all', error);
      setBusy(false);
      toast('Not everything could be reached. One more try will finish it.', { tone: 'warn' });
    }
  };
  return (
    <Screen title="Settings">
      <Stack gap={6}>
        {who.partner && (
          <Section className="mt-0" title="Sharing">
            <Card>
              <Stack gap={5}>
                <div>
                  <p className="mb-2 font-bold text-ink">Start my dial at</p>
                  <SegmentedControl<ShareLevel> label="Start my dial at" value={usual} onChange={(v) => keep(setUsual(v))}
                    options={[{ value: 'me', label: 'Just me' }, { value: 'sky', label: 'Sky' }, { value: 'full', label: 'Shown' }]} />
                </div>
                <Switch label="On choppy or foggy entries, start at Just me" value={rough} onChange={(v) => keep(setRough(v))} />
              </Stack>
            </Card>
          </Section>
        )}
        <Section className="mt-0" title="The pad"><Card><Switch label="Pick sea state from a list instead of dragging" value={list} onChange={(v) => keep(setList(v))} /></Card></Section>
        <Section className="mt-0" title="Your notes"><Button block variant="danger" loading={busy} onClick={() => void wipe()}>Delete all my Fluff-Ups</Button></Section>
        <p className="text-sm text-ink-2">Fluff-Up is a notebook, not a diagnosis. If you are in danger, contact local emergency services or a crisis line.</p>
      </Stack>
    </Screen>
  );
}
