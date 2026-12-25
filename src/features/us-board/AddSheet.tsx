// What shall we pin? Five tiles, then a photo with its caption or the sticker drawer (spec 3.1).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { ApiError, OfflineError } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { Button, PartnerGate, Sheet, TextField, cx, toast } from '@/core/ui';
import { StickerGrid } from '@/kits/us-common-kit';
import { newDoodle, requestReveal } from './boardUi';
import { useBoard } from './context';
import { COPY } from './content/copy';
import { CAPTION_MAX, pinRefusal } from './layout';

type Step = 'tiles' | 'photo' | 'sticker' | 'gate';

function Tile({ emoji, label, disabled, onClick, wide, hint }: { emoji: string; label: string; disabled?: boolean; onClick(): void; wide?: boolean; hint?: string }): ReactElement {
  return (
    <button
      type="button" disabled={disabled} onClick={onClick}
      className={cx(
        'rounded-card text-ink shadow-card transition-transform duration-150 ease-squish active:scale-95 disabled:opacity-45 motion-reduce:transition-none',
        wide ? 'col-span-2 flex items-center gap-3 bg-accent-soft px-4 py-3.5 text-left' : 'flex min-h-24 flex-col items-center justify-center gap-1 bg-surface-2 p-3',
      )}
    >
      <span aria-hidden="true" className="text-3xl leading-none">{emoji}</span>
      <span className="min-w-0">
        <span className="block font-bold">{label}</span>
        {hint && <span className="block text-sm text-ink-2">{hint}</span>}
      </span>
    </button>
  );
}

function photoError(error: unknown): string {
  if (error instanceof OfflineError) return COPY.offlinePhoto;
  if (error instanceof ApiError && error.code === 'rate_limited') return COPY.photoLimit;
  if (error instanceof ApiError && error.code === 'too_large') return COPY.photoTooBig;
  return COPY.photoFailed;
}

export function AddSheet({ open, onClose }: { open: boolean; onClose(): void }): ReactElement {
  const nav = useNav();
  const { partner, partnerName, onBoard, online, store } = useBoard();
  const [step, setStep] = useState<Step>('tiles');
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [caption, setCaption] = useState('');
  const [sending, setSending] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const alive = useRef(true);
  const full = pinRefusal(onBoard, 'note') !== null;

  useEffect(() => {
    if (!open) return;
    setStep('tiles');
    setPhoto(null);
    setCaption('');
  }, [open]);
  useEffect(() => () => void (photo && URL.revokeObjectURL(photo.url)), [photo]);
  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);

  const leave = (path: string): void => {
    onClose();
    nav.go(path);
  };
  const doodle = (): void => {
    const id = store.createDoodle();
    if (!id) return;
    newDoodle.set(id);
    leave(`/doodle/${id}/draw`);
  };
  const done = (id: string | null): void => {
    if (!id) return;
    onClose();
    requestReveal({ id, how: 'drop' });
  };
  const pinPhoto = async (): Promise<void> => {
    if (!photo || sending) return;
    setSending(true);
    try {
      const id = await store.pinPhoto(photo.file, caption);
      if (alive.current) done(id);
    } catch (error) {
      toast(photoError(error), { tone: 'bad', duration: 5000 });
    } finally {
      setSending(false);
    }
  };

  const title = step === 'photo' ? 'Pin a photo' : step === 'sticker' ? 'Pick a sticker' : step === 'gate' ? 'Doodle note' : 'Pin something';
  return (
    <Sheet
      open={open} onClose={onClose} title={title}
      footer={
        step === 'photo' && (
          <div className="flex flex-col gap-2">
            {!online && <p className="text-center text-sm text-ink-2" role="status">{COPY.offlinePhoto}</p>}
            <Button block loading={sending} disabled={!online} onClick={() => void pinPhoto()}>Pin it</Button>
          </div>
        )
      }
    >
      <input
        ref={picker} type="file" accept="image/*" className="hidden" aria-label="Choose a photo" tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          setPhoto({ file, url: URL.createObjectURL(file) });
          setStep('photo');
        }}
      />
      {step === 'tiles' && (
        <div className="flex flex-col gap-3">
          {full && <p className="rounded-control bg-warn-soft px-3 py-2.5 text-sm text-ink" role="status">{COPY.full}</p>}
          <div className="grid grid-cols-2 gap-3">
            <Tile emoji="📝" label="Note" disabled={full} onClick={() => leave('/note/new')} />
            <Tile emoji="✏️" label="Doodle" disabled={full} onClick={doodle} />
            <Tile emoji="📷" label="Photo" disabled={full} onClick={() => (pinRefusal(onBoard, 'photo') ? toast(COPY.photosFull, { tone: 'warn' }) : picker.current?.click())} />
            <Tile emoji="✨" label="Sticker" disabled={full} onClick={() => setStep('sticker')} />
            <Tile
              wide emoji="🎁" label={partner ? `Doodle note for ${partnerName}` : 'Doodle note'} hint="Draw it and send it in one go"
              onClick={() => (partner ? leave('/gift') : setStep('gate'))}
            />
          </div>
        </div>
      )}
      {step === 'gate' && <PartnerGate compact title="A doodle note needs someone to open it" />}
      {step === 'sticker' && <StickerGrid onPick={(id) => done(store.pinSticker(id))} />}
      {step === 'photo' && photo && (
        <div className="flex flex-col gap-4">
          <div className="mx-auto w-full max-w-64 rotate-[-2deg] rounded-[4px] bg-surface-2 p-3 pb-9 shadow-card">
            <img src={photo.url} alt="The photo you chose" className="max-h-72 w-full rounded-[2px] object-contain" />
          </div>
          <TextField label="Caption" placeholder="Optional" value={caption} onChange={setCaption} maxLength={CAPTION_MAX} showCount={caption.length > 40} />
          <Button variant="ghost" size="sm" onClick={() => picker.current?.click()}>Choose another</Button>
        </div>
      )}
    </Sheet>
  );
}
