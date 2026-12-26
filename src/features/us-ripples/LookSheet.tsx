// "Look at this": pick a photo, add a few words, send (spec 3.3). Nothing is stored until Send.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { ImagePlus } from 'lucide-react';
import { blobs } from '@/core/sdk';
import { Button, Sheet, TextField, toast } from '@/core/ui';
import { COPY } from './catalog';
import { NOTE_MAX } from './constants';
import { useRouteSheet } from './hooks';

export function LookSheet({ online, ready, onSend }: {
  online: boolean;
  /** may a photo go out now? Asked before anything is uploaded; the Pond explains a no */
  ready: () => boolean;
  onSend: (photo: { id: string; w: number; h: number }, words: string) => boolean;
}): ReactElement {
  const { open, close } = useRouteSheet();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [words, setWords] = useState('');
  const [busy, setBusy] = useState(false);
  const [queued, setQueued] = useState(false);

  useEffect(() => {
    input.current?.click();
  }, []);
  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const send = async (): Promise<void> => {
    if (!file || busy) return;
    if (!online) return setQueued(true);
    setQueued(false);
    if (!ready()) return;
    setBusy(true);
    try {
      const info = await blobs.upload(file, { maxEdge: 1600 });
      if (onSend({ id: info.id, w: info.width, h: info.height }, words)) close();
      else blobs.remove(info.id).catch((error: unknown) => console.warn('us-ripples: removing an unsent photo failed', error));
    } catch (error) {
      console.warn('us-ripples: uploading a photo failed', error);
      toast(COPY.lookFailed, { tone: 'warn', key: 'us-ripples.look' });
    } finally {
      setBusy(false);
    }
  };
  const latest = useRef(send);
  useEffect(() => {
    latest.current = send;
  });
  useEffect(() => {
    if (online && queued) void latest.current();
  }, [online, queued]);

  return (
    <Sheet
      open={open} onClose={close} title="Look at this"
      footer={<Button block loading={busy} disabled={!file || queued} onClick={() => void send()}>{!online && file ? COPY.lookOffline : 'Send'}</Button>}
    >
      <div className="flex flex-col gap-4">
        <input
          ref={input} type="file" accept="image/*" className="sr-only" aria-label="Photo" tabIndex={-1}
          onChange={(e) => {
            const picked = e.target.files?.[0];
            if (picked) setFile(picked);
            e.target.value = '';
          }}
        />
        {preview ? (
          <div className="flex flex-col items-center gap-2">
            <img src={preview} alt={words || 'The photo you picked'} className="max-h-60 max-w-full rounded-control object-contain" />
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => input.current?.click()}>Pick another</Button>
          </div>
        ) : (
          <button type="button" onClick={() => input.current?.click()} className="flex min-h-40 flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-line-strong text-ink-2 active:scale-[0.98]">
            <ImagePlus className="size-8" aria-hidden="true" />
            <span className="font-bold">Choose a photo</span>
          </button>
        )}
        <TextField label="A few words" optional value={words} onChange={setWords} maxLength={NOTE_MAX} placeholder={COPY.lookPlaceholder} />
      </div>
    </Sheet>
  );
}
