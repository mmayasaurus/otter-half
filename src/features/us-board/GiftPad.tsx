// A doodle note: drawn on this phone only, and handed over whole (spec 3.7, 4.11).
import { useRef, useState, type ReactElement } from 'react';
import { Send, Trash2 } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, IconButton, PartnerGate, Screen, TextField, confirmDialog, toast, useKeyboardInset } from '@/core/ui';
import { requestReveal } from './boardUi';
import { useBoard } from './context';
import { COPY } from './content/copy';
import { useDraftInk } from './inkStore';
import { CAPTION_MAX } from './layout';
import { PadSheet, PadTools, usePad, type PadHandle } from './Pad';
import { hasInk } from './strokes';

const FOLD_MS = 600;
const nothing = (): void => undefined;

export function GiftPad(): ReactElement {
  const { partner } = useBoard();
  if (!partner) {
    return (
      <Screen title="Doodle note">
        <PartnerGate title="A doodle note needs someone to open it" />
      </Screen>
    );
  }
  return <Gift name={partner.name} />;
}

function Gift({ name }: { name: string }): ReactElement {
  const nav = useNav();
  const still = useReducedMotion();
  const keyboard = useKeyboardInset();
  const { store } = useBoard();
  const draft = useDraftInk();
  const pad = usePad(draft, null, nothing);
  const sheet = useRef<PadHandle>(null);
  const [sending, setSending] = useState(false);

  const deliver = async (): Promise<void> => {
    if (sending || !hasInk(draft.rows)) return;
    const id = store.sendGift(draft.rows, draft.caption);
    if (!id) return;
    setSending(true);
    sfx.play('splash', { volume: 0.5 });
    haptics.success();
    await Promise.all([new Promise((resolve) => setTimeout(resolve, still ? 0 : FOLD_MS)), draft.reset()]);
    toast(COPY.giftSent(name), { tone: 'good', icon: '🎁' });
    requestReveal({ id, how: 'drop' });
    nav.back();
  };
  const startOver = async (): Promise<void> => {
    const sure = await confirmDialog({ title: 'Start this one over?', body: 'The drawing on this page goes. It only exists on this phone.', confirmLabel: 'Start over', cancelLabel: 'Keep it' });
    if (sure) await draft.reset();
  };

  return (
    <Screen
      title={`Doodle note for ${name}`} backLabel="Close" scroll={false} padded={false}
      actions={<IconButton label="Clear the page" icon={<Trash2 />} disabled={pad.strokes.length === 0 || sending} onClick={() => void sheet.current?.clear()} />}
      footer={
        <div className="flex flex-col gap-2.5">
          <div className={keyboard > 0 ? 'flex flex-col gap-2' : 'flex items-end gap-2'}>
            <div className="min-w-0 flex-1">
              <TextField label="A few words, if you like" hideLabel placeholder={keyboard > 0 ? 'Add a few words (optional)' : 'A few words'} value={draft.caption} onChange={draft.setCaption} maxLength={CAPTION_MAX} />
            </div>
            <Button icon={<Send />} disabled={!hasInk(draft.rows) || sending} aria-label={`Send to ${name}`} onClick={() => void deliver()}>
              <span className="max-w-28 truncate">Send to {name}</span>
            </Button>
          </div>
          {keyboard === 0 && <PadTools pad={pad} />}
        </div>
      }
    >
      {draft.restored && pad.strokes.length > 0 && !sending && (
        <div className="flex shrink-0 items-center justify-center gap-1 pt-1 text-sm text-ink-2" role="status">
          Picked up where you left off
          <Button size="sm" variant="ghost" onClick={() => void startOver()}>Start over</Button>
        </div>
      )}
      <PadSheet pad={pad} partner={null} handle={sheet} sending={sending} hint={`Draw something for ${name}. They see it when you send it.`} label="Doodle note page. Draw with a finger." />
    </Screen>
  );
}
