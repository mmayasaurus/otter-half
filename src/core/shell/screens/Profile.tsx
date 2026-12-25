// Change my name, colour and otter. Saved together with one button, so a half-finished outfit is never shared.
import { useState } from 'react';
import { Button, Screen, TextField, confirmDialog, toast } from '@/core/ui';
import { haptics, sfx } from '@/core/fx';
import { session, useMe, usePartner } from '@/core/sdk';
import { back } from '@/core/nav';
import { classifyCodeError } from '../logic/codes';
import { cleanName } from '../onboarding/draft';
import { ColorPicker } from '../parts/ColorPicker';
import { OtterDesigner } from '../parts/OtterDesigner';

export function ProfileScreen() {
  const me = useMe();
  const partner = usePartner();
  const [name, setName] = useState(me.name);
  const [color, setColor] = useState(me.color);
  const [otter, setOtter] = useState(me.otter);
  const [busy, setBusy] = useState(false);
  const clean = cleanName(name);
  const dirty = clean !== me.name || color !== me.color || JSON.stringify(otter) !== JSON.stringify(me.otter);

  const leave = async () => {
    if (!dirty || (await confirmDialog({ title: 'Leave without saving?', body: 'Your otter goes back to how it was.', confirmLabel: 'Leave', cancelLabel: 'Keep editing' }))) back();
  };
  const save = () => {
    if (!clean) return;
    setBusy(true);
    session.updateMe({ name: clean, color, otter }).then(
      () => {
        haptics.success();
        sfx.play('success');
        toast('Saved. Looking good.', { icon: '🦦' });
        back();
      },
      (error: unknown) => {
        setBusy(false);
        toast(classifyCodeError(error) === 'offline' ? 'Saving needs a connection. Your changes are still here.' : 'That did not save. Try again in a moment.', { tone: 'warn' });
      },
    );
  };
  return (
    <Screen title="You and your otter" back={() => void leave()} footer={<Button size="lg" block disabled={!dirty || !clean} loading={busy} onClick={save}>Save</Button>}>
      <div className="mx-auto flex max-w-[26rem] flex-col gap-6">
        <OtterDesigner look={otter} onChange={setOtter} />
        <TextField label="Your name" value={name} maxLength={24} onChange={setName} error={clean ? undefined : 'Type a name or a nickname.'} />
        <ColorPicker value={color} onChange={setColor} taken={partner} />
      </div>
    </Screen>
  );
}
