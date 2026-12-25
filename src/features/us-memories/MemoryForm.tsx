// Keep a memory, or change one (spec 3.6, 4.4, 4.5).
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { ImagePlus } from 'lucide-react';
import { haptics, prefersReducedMotion, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { newId, setPresenceRoute, useConnection } from '@/core/sdk';
import { Button, Chip, ChipGroup, Menu, Screen, TextArea, TextField, confirmDialog, cx, toast } from '@/core/ui';
import { RefChip, SyncWave, WhoChips, useHandoff, type Keepsake, type UsRef } from '@/kits/us-common-kit';
import { useSealedPair } from '@/kits/us-seal-kit';
import { SweepWave } from './art';
import { COPY, KEPT, TITLE_HINTS } from './copy';
import { useAbout, useDriftwood } from './hooks';
import { kidOf, pairIdOf, pickIndex } from './ids';
import { addDays, isAuthor, isFormKind, parseDay, validateMemory } from './logic';
import {
  CAPTION_MAX, COLL, FORM_KINDS, ID, PAIR_OPTIONS, PHOTOS_MAX, SIDE_MAX, TITLE_MAX, bareRef, kindInfo, type KeepsakeMeta, type MemoryInput, type SideBody,
} from './model';
import { localEntry, slotOfEntry, type OutboxItem, type StagedPhoto } from './outbox';
import { Picture, localUrlsOf, photoSrc, prepPhoto } from './photos';
import { createMemory, newSlot, report, saveEdit, writeSide } from './store';

const SAVED = `${ID}.form`;
const SWEEP_MS = 360;
const KIND_OPTIONS = FORM_KINDS.map((value) => ({ value, label: kindInfo(value).label, icon: kindInfo(value).emoji }));

// ------------------------------------------------------------------------------------ text that survives a reload

function readSaved(): Partial<MemoryInput> | null {
  try {
    const raw: unknown = JSON.parse(sessionStorage.getItem(SAVED) ?? 'null');
    return raw && typeof raw === 'object' ? raw : null;
  } catch {
    return null; // storage is off or the note is torn: an empty form is fine
  }
}
function writeSaved(form: MemoryInput | null): void {
  try {
    if (form) sessionStorage.setItem(SAVED, JSON.stringify(form));
    else sessionStorage.removeItem(SAVED);
  } catch {
    // Private windows may refuse storage. The form still works; only a reload would lose it.
  }
}
const text = (v: unknown): string => (typeof v === 'string' ? v : '');

// ------------------------------------------------------------------------------------------------- new and edit

export function NewMemoryForm(): ReactElement {
  const nav = useNav();
  const { ctx, outbox } = useDriftwood();
  const [id] = useState(newId);
  const kid = kidOf(bareRef('memory', id));
  const pair = useSealedPair<SideBody>(COLL.sides, pairIdOf(kid), PAIR_OPTIONS);
  // The draft is deleted on leaving; the form keeps what it brought.
  const handoff = useHandoff('new-memory');
  const [brought, setBrought] = useState(handoff);
  useEffect(() => { if (handoff) setBrought((b) => b ?? handoff); }, [handoff]);
  const draft = brought?.draft;
  const done = useRef<(() => void) | undefined>(undefined);
  done.current = brought?.done;

  const [saved] = useState(readSaved);
  const initial = useMemo<MemoryInput>(() => ({
    title: draft?.title ?? text(saved?.title), caption: text(saved?.caption), side: text(saved?.side), day: draft?.day ?? (text(saved?.day) || ctx.today),
    kind: isFormKind(text(saved?.kind)) ? (saved?.kind ?? 'memory') : 'memory', by: saved?.by ?? 'both',
  }), [draft, saved, ctx.today]);

  return (
    <Form
      key={brought ? 'brought' : 'blank'} heading="Keep a memory" action="Keep it" initial={initial} order={draft?.photos ?? []} from={draft?.from} withSide
      onLeave={() => { writeSaved(null); done.current?.(); }}
      onSave={async ({ input, order, staged }) => {
        const kept = await createMemory(ctx, outbox, { id, input, order, staged, from: draft?.from });
        if (!kept) return false;
        writeSaved(null);
        done.current?.();
        if (input.side) await writeSide(ctx, kept, pair, ctx.partner ? 'sealed' : 'plain', input.side).catch(report('tucking the side in'));
        sfx.play('splash', { volume: 0.5 });
        haptics.success();
        toast(KEPT[pickIndex(id, KEPT.length)] ?? KEPT[0], { icon: '🪵', key: 'us-memories.kept' });
        nav.go(`/memory/${id}`, { replace: true });
        return true;
      }}
    />
  );
}

/** Only the author gets here (see App): the screen redirects everyone else. */
export function EditMemoryForm({ k, meta }: { k: Keepsake; meta: KeepsakeMeta | undefined }): ReactElement {
  const nav = useNav();
  const { outbox } = useDriftwood();
  const { item } = useAbout(k.id);
  const [initial] = useState<MemoryInput>(() => ({
    title: k.title, caption: k.body ?? '', side: '', day: k.day, kind: isFormKind(k.kind) ? k.kind : 'memory', by: k.by,
  }));
  const [order] = useState(() => item?.order ?? k.photos ?? []);
  return (
    <Form
      heading="Edit memory" action="Save" initial={initial} order={order} meta={meta} item={item}
      onSave={async (change) => {
        if (!(await saveEdit(outbox, k, meta, change))) return false;
        haptics.light();
        nav.go(`/memory/${encodeURIComponent(k.source.id)}`, { replace: true });
        return true;
      }}
    />
  );
}

export const mayEdit = (k: Keepsake, meta: KeepsakeMeta | undefined, me: string): boolean => k.source.kind === 'memory' && isAuthor(k, meta, me);

// ---------------------------------------------------------------------------------------------------- the form

interface FormProps {
  heading: string;
  action: string;
  initial: MemoryInput;
  order: readonly string[];
  meta?: KeepsakeMeta;
  item?: OutboxItem;
  from?: UsRef;
  withSide?: boolean;
  onLeave?(): void;
  onSave(change: { input: MemoryInput; order: string[]; staged: StagedPhoto[] }): Promise<boolean>;
}

function Form({ heading, action, initial, order: startOrder, meta, item, from, withSide = false, onLeave, onSave }: FormProps): ReactElement {
  const nav = useNav();
  const { ctx, outbox } = useDriftwood();
  const { online } = useConnection();
  const [form, setForm] = useState(initial);
  const [order, setOrder] = useState<string[]>(() => [...startOrder]);
  const [staged, setStaged] = useState<StagedPhoto[]>([]);
  const [preparing, setPreparing] = useState(0);
  const [saving, setSaving] = useState(false);
  const [sweeping, setSweeping] = useState(false);
  const [picking, setPicking] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const set = <K extends keyof MemoryInput>(key: K, value: MemoryInput[K]): void => setForm((f) => ({ ...f, [key]: value }));

  useEffect(() => {
    setPresenceRoute(`/f/${ID}`);
    return () => setPresenceRoute(null);
  }, []);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial) || order.join() !== startOrder.join();
  const touched = !!(form.title.trim() || form.caption.trim() || form.side.trim());
  useEffect(() => {
    if (withSide && !saving) writeSaved(touched ? form : null);
  }, [withSide, saving, touched, form]);

  const count = useRef(order.length);
  count.current = order.length;
  const pick = async (files: File[]): Promise<void> => {
    const left = PHOTOS_MAX - count.current - preparing;
    if (files.length > left) toast(COPY.sixPhotos, { key: 'us-memories.six' });
    let wanted = files.slice(0, Math.max(0, left));
    const room = outbox.room() - staged.length - preparing;
    if (wanted.length > room) {
      toast(COPY.outboxFull, { tone: 'warn', key: 'us-memories.full' });
      wanted = wanted.slice(0, Math.max(0, room));
    }
    setPreparing((n) => n + wanted.length);
    // One at a time: six camera pictures decoded at once can take a phone's memory with them.
    for (const f of wanted) {
      try {
        const photo = await prepPhoto(f, newSlot());
        setStaged((s) => [...s, photo]);
        setOrder((o) => [...o, localEntry(photo.slot)]);
      } catch (e) {
        console.warn('[us-memories] a picked file could not be read:', e);
        toast(COPY.badPhoto, { tone: 'warn', key: 'us-memories.bad' });
      } finally {
        setPreparing((n) => n - 1);
      }
    }
  };

  const shotFor = (entry: string): string | null => {
    const slot = slotOfEntry(entry);
    if (slot === null) return photoSrc(entry, meta, 'thumb');
    const local = staged.find((s) => s.slot === slot) ?? item?.files.find((f) => f.slot === slot);
    return local ? localUrlsOf(local).thumb : null;
  };

  const ready = !!(form.title.trim() || form.caption.trim() || order.length > 0) && preparing === 0;
  const save = async (): Promise<void> => {
    if (saving) return;
    const checked = validateMemory(form, order.length, ctx.today);
    if (!checked.ok) return;
    setSaving(true);
    const sweep = withSide && !prefersReducedMotion();
    setSweeping(sweep);
    try {
      if (sweep) await new Promise((resolve) => setTimeout(resolve, SWEEP_MS));
      const kept = order.filter((entry) => shotFor(entry) !== null);
      if (await onSave({ input: checked.value, order: kept, staged: staged.filter((s) => kept.includes(localEntry(s.slot))) })) return;
      toast(COPY.notKept, { tone: 'warn' });
    } catch (e) {
      report('keeping a memory')(e);
      toast(COPY.notKept, { tone: 'warn' });
    }
    setSaving(false);
    setSweeping(false);
  };
  const leave = useCallback(async (): Promise<void> => {
    if (dirty && !(await confirmDialog({ title: 'Leave without keeping it?', confirmLabel: 'Leave', cancelLabel: 'Stay' }))) return;
    onLeave?.();
    nav.back();
  }, [dirty, onLeave, nav]);

  const yesterday = addDays(ctx.today, -1);
  const other = form.day !== ctx.today && form.day !== yesterday;
  const hint = TITLE_HINTS[pickIndex(ctx.today, TITLE_HINTS.length)];
  return (
    <Screen
      title={heading} back={() => void leave()}
      footer={<Button block size="lg" disabled={!ready} loading={saving} onClick={() => void save()}>{action}</Button>}
    >
      <form className="flex flex-col gap-6" onSubmit={(e) => { e.preventDefault(); if (ready) void save(); }}>
        {from ? <div className="flex flex-wrap items-center gap-x-3 text-sm font-semibold text-ink-2">From <RefChip target={from} /></div> : null}

        <div role="group" aria-label="Photos">
          <div className="dw-row -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
            {order.length + preparing < PHOTOS_MAX ? (
              <button type="button" onClick={() => file.current?.click()}
                className={cx('flex flex-none flex-col items-center justify-center gap-1.5 rounded-card border-2 border-dashed border-line-strong bg-surface font-bold text-ink-2 active:scale-[0.98]', order.length + preparing > 0 ? 'size-28' : 'h-32 w-full')}>
                <ImagePlus className="size-7 text-tone" aria-hidden="true" /> Add photos
              </button>
            ) : null}
            {order.map((entry, i) => {
              const src = shotFor(entry);
              if (!src) return null;
              const remove = (): void => setOrder((o) => o.filter((x) => x !== entry));
              return (
                <div key={entry} className="relative size-28 flex-none overflow-hidden rounded-card bg-surface-2 shadow-card" data-photo={i}>
                  <Picture src={src} alt={`Photo ${i + 1} of ${order.length}`} />
                  {slotOfEntry(entry) !== null && !online ? <span className="absolute bottom-1.5 left-1.5 rounded-pill bg-surface/90 px-2 py-1"><SyncWave pending /></span> : null}
                  <span className="absolute right-1 top-1 rounded-pill bg-surface/90 shadow-card">
                    <Menu label={`Photo ${i + 1}`} items={[
                      i > 0 && { label: 'Make first', icon: '🥇', onSelect: () => setOrder((o) => [entry, ...o.filter((x) => x !== entry)]) },
                      { label: 'Remove photo', icon: '✖️', onSelect: remove },
                    ]} />
                  </span>
                </div>
              );
            })}
            {Array.from({ length: preparing }, (_, i) => <div key={i} className="grid size-28 flex-none place-items-center rounded-card bg-surface-2" role="status" aria-label="Getting a photo ready"><SyncWave pending size={26} /></div>)}
          </div>
          <input ref={file} type="file" accept="image/*" multiple hidden aria-label="Add photos"
            onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ''; void pick(files); }} />
        </div>

        <TextField label="Title" optional value={form.title} maxLength={TITLE_MAX} placeholder={hint} enterKeyHint="next" onChange={(v) => set('title', v)} />

        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-bold text-ink-2">When</legend>
          <div className="flex flex-wrap gap-2">
            <Chip selected={form.day === ctx.today && !picking} onClick={() => { setPicking(false); set('day', ctx.today); }}>Today</Chip>
            <Chip selected={form.day === yesterday && !picking} onClick={() => { setPicking(false); set('day', yesterday); }}>Yesterday</Chip>
            <Chip selected={other || picking} onClick={() => setPicking(true)}>Pick a day</Chip>
          </div>
          {other || picking ? (
            <TextField className="mt-3" label="The day" hideLabel type="date" max={ctx.today} value={form.day} onChange={(v) => { if (parseDay(v)) set('day', v); }} />
          ) : null}
        </fieldset>

        <ChipGroup label="What kind" options={KIND_OPTIONS} value={form.kind} onChange={(v) => set('kind', v)} />

        <TextArea label="Caption" optional value={form.caption} maxLength={CAPTION_MAX} minRows={2} maxRows={6} showCount={form.caption.length >= CAPTION_MAX - 80}
          placeholder="As much or as little as you like" onChange={(v) => set('caption', v)} />

        <div>
          <p className="mb-1 text-sm font-bold text-ink-2" aria-hidden="true">Whose</p>
          <WhoChips value={form.by} onChange={(v) => set('by', v)} label="Whose" />
        </div>

        {withSide ? (
          <TextArea label="Your side" optional value={form.side} maxLength={SIDE_MAX} minRows={2} maxRows={6} showCount={form.side.length >= 110}
            hint={ctx.partner ? COPY.sideHelp(ctx.partner.name) : 'One line is plenty.'} onChange={(v) => set('side', v)} />
        ) : null}
      </form>
      {sweeping ? <SweepWave /> : null}
    </Screen>
  );
}
