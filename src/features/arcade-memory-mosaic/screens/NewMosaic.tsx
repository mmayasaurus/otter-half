import { useEffect, useMemo, useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { useNav } from '@/core/nav';
import { blobs, useConnection } from '@/core/sdk';
import { Button, Card, EmptyState, Menu, PartnerGate, Screen, Section, SegmentedControl, Spinner, Switch, TextArea, TextField, confirmDialog, cx, toast } from '@/core/ui';
import { newSeed } from '@/kits/arcade-kit';
import { COUNT_LINES, MAX_ACTIVE, NOTE_MAX, NOTE_PLACEHOLDERS, TITLE_MAX, TITLE_PLACEHOLDERS, WRAPS } from '../content';
import { TableFullError, createPuzzle, dropDraft, releaseBlob, saveDraft, useDraft, usePuzzle, usePuzzles, useSeats } from '../data';
import { makeCut } from '../logic/cut';
import { bigEnough, chooseGrid } from '../logic/grid';
import { loadPhoto } from '../render/sprites';
import { SCENE_IDS, SCENE_TITLES } from '../scenes/titles';
import { PIECE_COUNTS } from '../types';
import type { DraftDoc, PictureSource, PieceCount, WrapId } from '../types';
import { Parcel } from '../ui/Parcel';
import { Picture, pictureSize } from '../ui/Picture';
import type { AnyPicture, LocalPhoto } from '../ui/Picture';

const MAX_EDGE = 1600;
const SAVE_AFTER_MS = 800;
const oneOf = (list: readonly string[]): string => list[Math.floor(Math.random() * list.length)];

/** Reads a photo's size on this phone. Counts are judged at the size it will have after the upload. */
async function openFile(file: File): Promise<LocalPhoto> {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
  const k = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
  return { kind: 'file', url, w: Math.max(1, Math.round(img.naturalWidth * k)), h: Math.max(1, Math.round(img.naturalHeight * k)) };
}

export interface NewMosaicProps {
  gift: boolean;
  blob?: string;
  again?: string;
}

export function NewMosaic({ gift, blob, again }: NewMosaicProps) {
  const nav = useNav();
  const seats = useSeats();
  const { online } = useConnection();
  const { active, loading } = usePuzzles();
  const old = usePuzzle(again ?? '').puzzle;
  const saved = useDraft(seats.mySeat);
  const input = useRef<HTMLInputElement>(null);
  const file = useRef<File | null>(null);

  const [picture, setPicture] = useState<AnyPicture | undefined>();
  const [count, setCount] = useState<PieceCount>(24);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [wrap, setWrap] = useState<WrapId>('kelp-stripe');
  const [stopwatch, setStopwatch] = useState(false);
  const [choosing, setChoosing] = useState(!blob && !again);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [seed] = useState(() => Number(newSeed()));
  const [hints] = useState(() => ({ title: oneOf(TITLE_PLACEHOLDERS), note: oneOf(NOTE_PLACEHOLDERS) }));

  // ?blob=: a photo that belongs to Memories
  useEffect(() => {
    if (!blob) return undefined;
    let gone = false;
    loadPhoto(blob).then(
      (img) => !gone && setPicture({ kind: 'photo', blobId: blob, w: img.naturalWidth, h: img.naturalHeight, owned: false }),
      () => !gone && setMissing(true),
    );
    return () => {
      gone = true;
    };
  }, [blob]);

  // ?again=: the same picture, a fresh cut
  const oldSource = old?.data.source;
  useEffect(() => {
    if (oldSource) setPicture((now) => now ?? oldSource);
  }, [oldSource]);

  // A surprise picks up where its draft was left
  const restored = useRef(false);
  useEffect(() => {
    if (!gift || saved.loading || restored.current) return;
    restored.current = true;
    const d = saved.data;
    if (!d) return;
    if (d.source && !blob && !again) {
      setPicture(d.source);
      setChoosing(false);
    }
    setCount(d.count);
    setTitle(d.title);
    setNote(d.note);
    setWrap(d.wrap);
  }, [gift, saved, blob, again]);

  const source: PictureSource | undefined = picture && picture.kind !== 'file' ? picture : undefined;
  const sent = useRef(false);
  const draft = useRef<DraftDoc | null>(null);
  useEffect(() => {
    if (!gift || !restored.current || sent.current || !seats.partner) return undefined;
    if (!source && !title.trim() && !note.trim()) return undefined;
    const now: DraftDoc = { ...(source ? { source } : {}), count, title, note, wrap };
    draft.current = now;
    const save = (): void => {
      if (draft.current !== now || sent.current) return;
      draft.current = null;
      void saveDraft(seats.mySeat, now).catch(() => undefined);
    };
    const timer = setTimeout(save, SAVE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [gift, source, count, title, note, wrap, seats]);
  // Leaving inside the 800 ms still keeps the last words.
  const mySeat = seats.mySeat;
  useEffect(() => () => {
    if (draft.current && !sent.current) void saveDraft(mySeat, draft.current).catch(() => undefined);
  }, [mySeat]);

  const localUrl = picture?.kind === 'file' ? picture.url : undefined;
  useEffect(() => (localUrl ? () => URL.revokeObjectURL(localUrl) : undefined), [localUrl]);

  const size = picture ? pictureSize(picture) : { w: 900, h: 1200 };
  const allowed = (n: PieceCount): boolean => !picture || picture.kind === 'scene' || bigEnough(chooseGrid(size.w, size.h, n));
  const chosen = allowed(count) ? count : [...PIECE_COUNTS].reverse().find((n) => n < count && allowed(n)) ?? 12;
  const tooSmall = PIECE_COUNTS.filter((n) => !allowed(n));
  const grid = useMemo(() => chooseGrid(size.w, size.h, chosen), [size.w, size.h, chosen]);
  const cut = useMemo(() => makeCut({ ...grid, seed }), [grid, seed]);

  const upload = async (f: File): Promise<PictureSource> => {
    const info = await blobs.upload(f, { maxEdge: MAX_EDGE });
    return { kind: 'photo', blobId: info.id, w: info.width, h: info.height, owned: true };
  };

  const take = async (f: File | undefined): Promise<void> => {
    if (!f) return;
    const before = source;
    let local: LocalPhoto;
    try {
      local = await openFile(f);
    } catch {
      toast("This phone can't read that picture. Try another?", { tone: 'warn' });
      return;
    }
    file.current = f;
    setPicture(local);
    setChoosing(false);
    if (!gift) return;
    // A draft can only remember a picture the server already keeps.
    setUploading(true);
    try {
      const kept = await upload(f);
      file.current = null;
      setPicture(kept);
      if (before) releaseBlob(before);
    } catch {
      toast("That photo didn't make it. Try again?", { tone: 'warn' });
    } finally {
      setUploading(false);
    }
  };

  const chooseScene = (next: PictureSource): void => {
    if (gift && source) releaseBlob(source);
    file.current = null;
    setPicture(next);
    setChoosing(false);
  };

  const submit = async (): Promise<void> => {
    if (!picture || busy) return;
    setBusy(true);
    let ready = source;
    if (!ready && file.current) {
      try {
        ready = await upload(file.current);
        file.current = null;
        setPicture(ready);
      } catch {
        toast("That photo didn't make it. Try again?", { tone: 'warn' });
        setBusy(false);
        return;
      }
    }
    if (!ready) {
      setBusy(false);
      return;
    }
    try {
      sent.current = true;
      const id = await createPuzzle({ source: ready, count: chosen, title, stopwatch, seed, ...(gift ? { gift: { wrap, note } } : {}) }, seats);
      if (gift) {
        toast('Wrapped and on its way.', { tone: 'good' });
        nav.go('/', { replace: true });
      } else nav.go(`/p/${id}`, { replace: true });
    } catch (err) {
      sent.current = false;
      setBusy(false);
      toast(err instanceof TableFullError ? "The table's full. Finish one or take one off first." : "That didn't work. Try again?", { tone: 'warn' });
    }
  };

  const heading = gift ? 'Wrap a surprise' : 'New mosaic';
  if (gift && !seats.partner) return <Screen title={heading}><div className="pt-3"><PartnerGate partner={null} /></div></Screen>;
  if (!loading && !busy && active.length >= MAX_ACTIVE) {
    return (
      <Screen title={heading}>
        <EmptyState icon="🧩" title="The table's full" body="Finish one or take one off first." action={<Button onClick={() => nav.go('/', { replace: true })}>Back to the table</Button>} />
      </Screen>
    );
  }
  if (missing && !picture) {
    return (
      <Screen title={heading}>
        <EmptyState
          icon="🐚" title="We couldn't find that photo" body="It may have been deleted, or there's no connection right now."
          action={<Button onClick={() => { setMissing(false); setChoosing(true); }}>Choose another</Button>}
        />
      </Screen>
    );
  }

  const needsNet = picture?.kind === 'file' && !online;
  const footerNote = needsNet ? 'Photos need a connection to upload. Cove scenes work offline.'
    : !picture ? 'Pick a picture first.' : gift && !note.trim() ? 'Add a note for the last piece.' : undefined;
  return (
    <Screen
      title={heading} subtitle={gift ? `For ${seats.partner?.name}` : undefined}
      actions={gift && saved.data && (
        <Menu label="Draft" items={[{
          label: 'Throw the draft away', icon: Trash2, danger: true,
          onSelect: () => void (async () => {
            if (!(await confirmDialog({ title: 'Throw this draft away?', body: 'The picture, the note and the wrapping go with it.', confirmLabel: 'Throw it away', cancelLabel: 'Keep it', danger: true }))) return;
            sent.current = true;
            await dropDraft(seats.mySeat);
            releaseBlob(source);
            nav.go('/', { replace: true });
          })(),
        }]} />
      )}
      footer={(
        <>
          {footerNote && <p className="mb-2 text-center text-sm text-ink-2">{footerNote}</p>}
          <Button block size="lg" loading={busy} disabled={!picture || uploading || needsNet || (gift && !note.trim())} onClick={() => void submit()} data-testid="mosaic-cut">
            {gift ? 'Wrap and send' : 'Cut it up'}
          </Button>
        </>
      )}
    >
      <div className="flex flex-col gap-6 pt-3">
        <Section title="Picture" action={!choosing && picture && <Button size="sm" variant="ghost" onClick={() => setChoosing(true)}>Change</Button>}>
          {picture && (
            <figure className="mb-3 flex flex-col items-center gap-2">
              <div className="relative w-full" style={{ maxWidth: `min(100%, ${Math.round((320 * grid.crop.w) / grid.crop.h)}px)` }} data-testid="mosaic-preview">
                <Picture
                  picture={picture} crop={grid.crop} cut={cut} className="rounded-control"
                  alt={picture.kind === 'scene' ? SCENE_TITLES[picture.sceneId] : 'Your picture with the cut drawn over it'}
                />
                {uploading && <span className="absolute inset-0 flex items-center justify-center rounded-control bg-scrim"><Spinner label="Tucking the photo away" /></span>}
              </div>
              {grid.trimmed !== 'none' && (
                <figcaption className="text-center text-sm text-ink-2">
                  Trimmed a little at the {grid.trimmed === 'sides' ? 'sides' : 'top and bottom'} so the pieces come out even.
                </figcaption>
              )}
            </figure>
          )}
          {!picture && !choosing && <div className="flex h-40 items-center justify-center"><Spinner label="Fetching the photo" /></div>}
          {choosing && (
            <>
              <input
                ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label="Choose a photo" data-testid="mosaic-file"
                onChange={(e) => {
                  void take(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <Button block variant="secondary" size="lg" icon={ImagePlus} onClick={() => input.current?.click()} disabled={gift && !online}>Choose a photo</Button>
              {gift && !online && <p className="mt-1.5 text-sm text-ink-2">Photos need a connection to upload. Cove scenes work offline.</p>}
              <h3 className="mb-2 mt-5 font-bold">Cove scenes</h3>
              <div className="-mx-4 flex snap-x scroll-px-4 items-start gap-3 overflow-x-auto px-4 pb-3 pt-1" role="group" aria-label="Cove scenes">
                {SCENE_IDS.map((id) => {
                  const on = picture?.kind === 'scene' && picture.sceneId === id;
                  return (
                    <Card
                      key={id} padded={false} onClick={() => chooseScene({ kind: 'scene', sceneId: id })} aria-pressed={on} data-testid={`scene-${id}`}
                      className={cx('w-32 flex-none snap-start', on && 'outline-3 outline-primary')}
                    >
                      <span className="block aspect-3/4"><Picture picture={{ kind: 'scene', sceneId: id }} cover alt="" /></span>
                      <span className="flex min-h-12 items-center justify-center px-2 py-1.5 text-center text-sm font-bold leading-tight">{SCENE_TITLES[id]}</span>
                    </Card>
                  );
                })}
              </div>
            </>
          )}
        </Section>

        <Section title="Pieces">
          <SegmentedControl
            label="How many pieces" value={chosen} onChange={setCount}
            options={PIECE_COUNTS.map((n) => ({ value: n, label: String(n), ariaLabel: `${n} pieces`, disabled: !allowed(n) }))}
          />
          <p className="mt-2 text-ink-2">{chosen}: {COUNT_LINES[chosen]}</p>
          {tooSmall.length > 0 && <p className="mt-1 text-sm text-ink-2">This picture is too small for {tooSmall.join(' or ')} pieces.</p>}
        </Section>

        <Section title="Details">
          <div className="flex flex-col gap-5">
            <TextField label="Name (optional)" value={title} onChange={setTitle} maxLength={TITLE_MAX} placeholder={hints.title} />
            {!gift && <Switch label="Stopwatch" description="Counts only while one of you is puzzling. Can't be added later." value={stopwatch} onChange={setStopwatch} />}
            {gift && (
              <>
                <TextArea label="Your note" value={note} onChange={setNote} maxLength={NOTE_MAX} showCount placeholder={hints.note} hint="Opens when the last piece clicks in." />
                <div>
                  <p className="mb-2 font-bold" id="wrap-label">Wrapping</p>
                  <div className="grid grid-cols-3 gap-3" role="group" aria-labelledby="wrap-label">
                    {WRAPS.map((w) => (
                      <Card key={w.id} padded={false} onClick={() => setWrap(w.id)} aria-pressed={wrap === w.id} className={cx(wrap === w.id && 'outline-3 outline-primary')}>
                        <span className="block aspect-square"><Parcel wrap={w.id} /></span>
                        <span className="block px-1 py-1.5 text-center text-sm font-bold">{w.title}</span>
                      </Card>
                    ))}
                  </div>
                </div>
                <p className="text-ink-2">{seats.partner?.name} won't see the picture until it's finished.</p>
              </>
            )}
          </div>
        </Section>
      </div>
    </Screen>
  );
}
