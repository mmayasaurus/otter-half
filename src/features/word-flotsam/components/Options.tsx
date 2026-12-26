// The settings sheet and the how-to, behind header buttons.
import { useState } from 'react';
import { CircleHelp, Flag, Settings2 } from 'lucide-react';
import { useMySetting } from '@/core/services';
import { Button, IconButton, Menu, Sheet, Stack, Switch } from '@/core/ui';
import { HowToSheet, useHowTo, WordPrefsSection } from '@/kits/word-play-kit';
import { ID, SETTING } from '../config';
import { HOW_TO_STEPS } from './art';

const HOW_TO_TITLE = 'How Flotsam works';

function Sheets({ settings, onSettings, reading, onReading }: { settings: boolean; onSettings(open: boolean): void; reading: boolean; onReading(open: boolean): void }) {
  const [confirm, setConfirm] = useMySetting(SETTING.confirmEndEarly, true);
  return (
    <>
      <Sheet open={settings} onClose={() => onSettings(false)} title="Flotsam settings">
        <Stack>
          <Switch label="Confirm before ending early" value={confirm} onChange={(v) => void setConfirm(v)} />
          <WordPrefsSection />
          <p className="text-sm text-ink-2">Calm mode takes the clock out of Solo run. Races between you keep theirs, so they stay fair.</p>
          <Button
            variant="secondary" icon={CircleHelp}
            onClick={() => {
              onSettings(false);
              onReading(true);
            }}
          >
            How to play
          </Button>
        </Stack>
      </Sheet>
      <HowToSheet title={HOW_TO_TITLE} steps={HOW_TO_STEPS} open={reading} onClose={() => onReading(false)} />
    </>
  );
}

/** The lobby's two buttons. The guide opens by itself on the very first visit. */
export function LobbyOptions() {
  const howTo = useHowTo(ID);
  const [settings, setSettings] = useState(false);
  return (
    <>
      <IconButton label="How to play" icon={CircleHelp} onClick={howTo.show} />
      <IconButton label="Flotsam settings" icon={Settings2} onClick={() => setSettings(true)} />
      <Sheets settings={settings} onSettings={setSettings} reading={howTo.open} onReading={(open) => (open ? howTo.show() : howTo.hide())} />
    </>
  );
}

/** The menu of a play screen. `onDone` is only there while there is something to end. */
export function PlayMenu({ onDone, doneLabel = "I'm done" }: { onDone?: () => void; doneLabel?: string }) {
  const [settings, setSettings] = useState(false);
  const [reading, setReading] = useState(false);
  return (
    <>
      <Menu
        label="Round menu"
        items={[
          onDone !== undefined && { label: doneLabel, icon: Flag, onSelect: onDone },
          { label: 'Settings', icon: Settings2, onSelect: () => setSettings(true) },
          { label: 'How to play', icon: CircleHelp, onSelect: () => setReading(true) },
        ]}
      />
      <Sheets settings={settings} onSettings={setSettings} reading={reading} onReading={setReading} />
    </>
  );
}
