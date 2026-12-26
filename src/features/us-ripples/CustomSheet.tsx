// Design one of the couple's two own ripples (spec 3.4).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { now } from '@/core/sdk';
import { Button, ChipGroup, EmojiPicker, Sheet, Skeleton, TextField, confirmDialog, toast } from '@/core/ui';
import { clearCustom, saveCustom } from './actions';
import { soloScene } from './anims';
import { COPY, CUSTOM_ANIMS, CUSTOM_IDEAS } from './catalog';
import { CUSTOM_LABEL_MAX } from './constants';
import { useRaft, useRouteSheet } from './hooks';
import { tidy } from './sky';
import { Performer, Water, useStage } from './Stage';
import type { AnimId, CustomRipple } from './types';

export function CustomSheet({ slot, current, loading }: { slot: 1 | 2; current: CustomRipple | null; loading: boolean }): ReactElement {
  const { open, close } = useRouteSheet();
  const { me, partner } = useRaft();
  const stage = useStage();
  const [emoji, setEmoji] = useState<string | null>(current?.emoji ?? null);
  const [label, setLabel] = useState(current?.label ?? '');
  const [anim, setAnim] = useState<AnimId>(current?.anim ?? 'wave');
  const [idea] = useState(() => CUSTOM_IDEAS[Math.floor(now() / 1000) % CUSTOM_IDEAS.length]);
  const filled = useRef(current != null);
  useEffect(() => {
    // A cold deep link opens before the slot has been read from the device.
    if (filled.current || !current) return;
    filled.current = true;
    setEmoji(current.emoji);
    setLabel(current.label);
    setAnim(current.anim);
  }, [current]);

  const name = tidy(label, CUSTOM_LABEL_MAX);
  const save = (): void => {
    if (!emoji || !name) return;
    saveCustom(me, slot, { emoji, label: name, anim });
    toast(partner ? `“${name}” is on both your ponds.` : `“${name}” is on the pond.`, { icon: emoji });
    close();
  };
  const clear = async (): Promise<void> => {
    const yes = await confirmDialog({ title: 'Clear this slot?', body: 'It goes from both your ponds. Ripples already sent stay as they are.', confirmLabel: 'Clear slot', danger: true });
    if (!yes) return;
    clearCustom(slot);
    close();
  };

  return (
    <Sheet
      open={open} onClose={close} title={current ? 'Change your ripple' : 'Design a ripple'} description={COPY.customFooter} size="full"
      footer={(
        <div className="flex gap-2">
          {current ? <Button variant="ghost" onClick={() => void clear()}>Clear slot</Button> : null}
          <Button className="flex-1" disabled={!emoji || !name} onClick={save}>{name && !emoji ? 'Pick an emoji first' : 'Save'}</Button>
        </div>
      )}
    >
      {loading ? <Skeleton className="h-64 w-full" /> : (
        <div className="flex flex-col gap-5">
          <Water className="grid h-28 place-items-center rounded-card"><Performer member={me} side="left" playing={stage.playing} mood="happy" /></Water>
          <TextField label="What it says" value={label} onChange={setLabel} maxLength={CUSTOM_LABEL_MAX} showCount placeholder={`${idea.emoji} ${idea.label}`} />
          <ChipGroup
            label="How your otter does it" options={CUSTOM_ANIMS.map((a) => ({ value: a.id, label: a.label }))} value={anim}
            onChange={(next: AnimId) => {
              setAnim(next);
              stage.perform(soloScene(next, 'left'), 0.6);
            }}
          />
          <div className="flex flex-col gap-2">
            <p aria-hidden="true" className="px-1 text-sm font-bold text-ink">Its emoji</p>
            <EmojiPicker label="Its emoji" value={emoji} onChange={setEmoji} />
          </div>
        </div>
      )}
    </Sheet>
  );
}
