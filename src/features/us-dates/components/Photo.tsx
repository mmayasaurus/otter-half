// One photo per person per stamp: choosing it, and looking at it large.
import { useRef, useState, type ReactElement } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { ApiError, blobs, OfflineError } from '@/core/sdk';
import { Button, Sheet } from '@/core/ui';
import type { BlobId } from '../types';

const problem = (e: unknown): string => {
  if (e instanceof OfflineError) return "Add the photo when you're back in range.";
  if (e instanceof ApiError && e.code === 'rate_limited') return "That's a lot of photos for one day. Try again tomorrow.";
  if (e instanceof ApiError && (e.code === 'too_large' || e.code === 'raft_full')) return 'That photo is too big, or your photo space is full.';
  return "That photo didn't make it. Try once more?";
};

export function PhotoField({ value, onChange, online }: { value?: BlobId; onChange(id: BlobId | undefined): void; online: boolean }): ReactElement {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pick = async (file: File | undefined): Promise<void> => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      onChange((await blobs.upload(file, { maxEdge: 1600 })).id);
    } catch (e) {
      setError(problem(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-3">
        {value && <img src={blobs.url(value)} alt="Your photo" className="size-20 rounded-control border border-line object-cover" />}
        <Button variant="secondary" size={value ? 'sm' : 'md'} icon={ImagePlus} loading={busy} disabled={!online} onClick={() => input.current?.click()}>
          {value ? 'Replace' : 'Add a photo'}
        </Button>
        {value && <Button variant="ghost" size="sm" icon={Trash2} disabled={busy} onClick={() => onChange(undefined)}>Remove</Button>}
        <input ref={input} type="file" accept="image/*" className="hidden" aria-label="Choose a photo" tabIndex={-1}
          onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; void pick(file); }} />
      </div>
      {!online && <p className="text-sm text-ink-2">Add the photo when you&rsquo;re back in range.</p>}
      {error && online && <p role="alert" className="text-sm font-semibold text-bad">{error}</p>}
    </div>
  );
}

/** A photo in the flow of a page. A tap shows all of it. */
export function Photo({ id, alt }: { id: BlobId; alt: string }): ReactElement {
  const [open, setOpen] = useState(false);
  const [broken, setBroken] = useState(false);
  if (broken) return <p className="rounded-control bg-surface-2 p-3 text-sm text-ink-2">This photo shows up when you&rsquo;re back in range.</p>;
  return (
    <>
      <button type="button" aria-label={`Look closer: ${alt}`} onClick={() => setOpen(true)} className="block w-full overflow-hidden rounded-control border border-line">
        <img src={blobs.url(id)} alt={alt} loading="lazy" onError={() => setBroken(true)} className="max-h-72 w-full object-cover" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} label={alt} size="full">
        <img src={blobs.url(id)} alt={alt} className="mx-auto max-h-[78dvh] w-full rounded-control object-contain" />
      </Sheet>
    </>
  );
}
