// Turning a message into a keepsake in Driftwood (spec 4.12). The kit decides how it is shown there.
import { useState, type ReactElement } from 'react';
import { haptics, sfx } from '@/core/fx';
import { day } from '@/core/services';
import { Button, ChipGroup, Sheet, TextField, toast } from '@/core/ui';
import { keep } from '@/kits/us-common-kit';
import type { KeepsakeKind } from '@/kits/us-common-kit';
import type { Msg } from '../model';
import { t } from '../content/copy';
import { background, labels } from '../data/env';
import { messageRef } from '../data/send';
import { cap, oneLine, snippetOf } from '../logic/preview';

const KINDS: Array<{ value: KeepsakeKind; label: string }> = [
  { value: 'memory', label: 'Memory' }, { value: 'laugh', label: 'Laugh' }, { value: 'win', label: 'Win' }, { value: 'first', label: 'First' },
];
const TITLE_MAX = 60;
const BODY_MAX = 500;

function defaultTitle(msg: Msg): string {
  if (msg.d.text) return cap(oneLine(msg.d.text), TITLE_MAX);
  if (msg.d.kind === 'photo') return 'A photo from chat';
  return msg.d.kind === 'sticker' || msg.d.kind === 'tap' ? 'A sticker from chat' : 'Something from chat';
}

function KeepForm({ msg, onClose }: { msg: Msg; onClose(): void }): ReactElement {
  const [title, setTitle] = useState(() => defaultTitle(msg));
  const [kind, setKind] = useState<KeepsakeKind>('memory');
  const save = async (): Promise<void> => {
    const { d } = msg;
    onClose();
    const result = await keep({
      day: day.key(d.at), kind, title: title.trim() || defaultTitle(msg), by: msg.by, source: messageRef(msg, snippetOf(d, labels)),
      ...(d.text ? { body: d.text.slice(0, BODY_MAX) } : {}), ...(d.photos?.length ? { photos: d.photos.map((p) => p.id) } : {}),
    });
    if (result.ok) {
      sfx.play('success', { volume: 0.4 });
      haptics.success();
    }
    toast(t(result.ok ? 'keep.toast' : 'keep.refused'));
  };
  return (
    <div className="flex flex-col gap-5">
      <TextField label="Title" value={title} onChange={setTitle} maxLength={TITLE_MAX} />
      <ChipGroup label="What kind of moment?" options={KINDS} value={kind} onChange={setKind} />
      <Button block size="lg" onClick={() => background('keeping a message', save())}>Keep it</Button>
    </div>
  );
}

export function KeepSheet({ msg, onClose }: { msg: Msg | null; onClose(): void }): ReactElement {
  const [shown, setShown] = useState(msg);
  if (msg && msg !== shown) setShown(msg);
  return (
    <Sheet open={msg !== null} onClose={onClose} title={t('star.keep')} description="It joins the scrapbook you share.">
      {shown ? <KeepForm key={shown.id} msg={shown} onClose={onClose} /> : null}
    </Sheet>
  );
}
