// A dare photo: a thumbnail, and a full view with the two things you can do with it.
import { useState } from 'react';
import { blobs, useConnection } from '@/core/sdk';
import { Button, Dialog, confirmDialog, toast } from '@/core/ui';
import { removePhoto } from '../store';

async function saveToPhone(blobId: string): Promise<void> {
  const res = await fetch(blobs.url(blobId));
  if (!res.ok) throw new Error(`photo ${res.status}`);
  const file = await res.blob();
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = `dare-photo.${file.type.split('/')[1]?.replace('jpeg', 'jpg') ?? 'jpg'}`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function Photo({ turnKey, blobId, text }: { turnKey: string; blobId: string; text: string }) {
  const { online } = useConnection();
  const [open, setOpen] = useState(false);
  const [lost, setLost] = useState(false);
  const [busy, setBusy] = useState(false);
  const alt = `Photo for the dare: ${text}`;
  const run = (job: () => Promise<void>, sorry: string) => async () => {
    setBusy(true);
    try { await job(); } catch { toast(online ? sorry : 'That needs a connection. Try again in a bit.', { key: 'ds-photo' }); } finally { setBusy(false); }
  };
  const remove = run(async () => {
    const sure = await confirmDialog({ title: 'Remove this photo for both of you?', confirmLabel: 'Remove photo', cancelLabel: 'Keep it', danger: true });
    if (!sure) return;
    await removePhoto(turnKey, blobId);
    setOpen(false);
  }, 'The photo would not go. Give it another go.');

  if (lost) return <p className="text-sm text-ink-2">{online ? 'The photo could not be fetched.' : 'The photo shows once you are back online.'}</p>;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`Open: ${alt}`}
        className="block w-full overflow-hidden rounded-[1rem] bg-surface-2">
        <img src={blobs.url(blobId)} alt={alt} onError={() => setLost(true)} className="max-h-64 min-h-32 w-full object-cover" />
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Dare photo"
        actions={<Button onClick={() => setOpen(false)}>Close</Button>}>
        <div className="flex flex-col gap-3">
          <img src={blobs.url(blobId)} alt={alt} className="max-h-[52dvh] w-full rounded-[1rem] object-contain" />
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="ghost" size="sm" disabled={busy} onClick={run(() => saveToPhone(blobId), 'The photo would not save. Give it another go.')}>Save to my phone</Button>
            <Button variant="ghost" size="sm" disabled={busy} onClick={remove}>Remove photo</Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
