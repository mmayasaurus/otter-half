// The settings sheet and the how-to, behind two header buttons.
import { useState } from 'react';
import { CircleHelp, Settings2 } from 'lucide-react';
import { useMySetting } from '@/core/services';
import { Button, IconButton, Sheet, Stack, Switch } from '@/core/ui';
import { HowToSheet, useCalmMode, useHowTo } from '@/kits/word-play-kit';
import { ID, SETTING } from '../config';
import { HOW_TO_STEPS } from './art';

const HOW_TO_TITLE = 'How the Tidepool works';

/**
 * `welcome` also opens the how-to by itself on the very first visit. While it is 'soon', this phone is still reading what
 * it knows, and a returning player must not be greeted as a new one.
 */
export function Options({ welcome }: { welcome?: 'soon' | 'now' }) {
  const [open, setOpen] = useState(false);
  const [reading, setReading] = useState(false);
  const [calm, setCalm] = useCalmMode();
  const [confirm, setConfirm] = useMySetting(SETTING.confirmEndEarly, true);
  const [preview, setPreview] = useMySetting(SETTING.showPreview, true);
  return (
    <>
      {welcome === 'soon' && <IconButton label="How to play" icon={CircleHelp} onClick={() => setReading(true)} />}
      {welcome === 'now' && <Welcome />}
      <IconButton label="Tidepool settings" icon={Settings2} onClick={() => setOpen(true)} />
      <Sheet open={open} onClose={() => setOpen(false)} title="Tidepool settings">
        <Stack>
          <Switch label="Calm mode" description="No clock in practice and in Clear the Pool. Races between you keep theirs, so they stay fair. Applies to every word game." value={calm} onChange={setCalm} />
          <Switch label="Confirm before ending early" value={confirm} onChange={(v) => void setConfirm(v)} />
          <Switch label="Show letters while tracing" description="The strip under the grid, with the Net it button for tapping." value={preview} onChange={(v) => void setPreview(v)} />
          <Button
            variant="secondary" icon={CircleHelp}
            onClick={() => {
              setOpen(false);
              setReading(true);
            }}
          >
            How to play
          </Button>
        </Stack>
      </Sheet>
      <HowToSheet title={HOW_TO_TITLE} steps={HOW_TO_STEPS} open={reading} onClose={() => setReading(false)} />
    </>
  );
}

function Welcome() {
  const howTo = useHowTo(ID);
  return (
    <>
      <IconButton label="How to play" icon={CircleHelp} onClick={howTo.show} />
      <HowToSheet title={HOW_TO_TITLE} steps={HOW_TO_STEPS} open={howTo.open} onClose={howTo.hide} />
    </>
  );
}
