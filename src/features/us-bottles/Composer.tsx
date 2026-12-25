// /draft/:id — write the letter, dress it, choose how it opens. Also the short sheet for a capsule drop.
import { useCallback, useRef, useState, type ReactElement } from 'react';
import { ImagePlus, Reply, Scroll, Sticker as StickerIcon } from 'lucide-react';
import { blobs } from '@/core/sdk';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, Card, Chip, EmptyState, Menu, OtterAvatar, Screen, Sheet, Skeleton, TextArea, confirmDialog, toast, useKeyboardInset } from '@/core/ui';
import { RefChip, Sticker, StickerGrid } from '@/kits/us-common-kit';
import { sealErrorMessage } from '@/kits/us-seal-kit';
import { dropIn } from './capsuleStore';
import { PLACEHOLDERS, PROBLEMS } from './copy';
import { CorkSheet, useSealCtx } from './CorkSheet';
import { Corking, SentPanel, type SentNote } from './Corking';
import { canCork, defaultLabel, pickLine, validateDraft } from './logic';
import { LIMITS, routes, type BottleDraft, type DraftRule, type PhotoRef } from './model';
import { PaperSheet } from './Paper';
import { PaperPicker, PhotoSlot } from './PaperPicker';
import { deleteDraft, quietly, rulePatch, sealNote } from './store';
import { useDraft } from './useDraft';
import { useCapsule, useSent, type Us } from './useNotes';
import { usePhotoUpload } from './usePhoto';

export function Composer({ id, us }: { id: string; us: Us }): ReactElement {
  const nav = useNav();
  const still = useReducedMotion();
  const keyboard = useKeyboardInset();
  const { draft: live, loading, save, flush } = useDraft(id);
  // Corking deletes the draft a moment before the scene starts: keep showing what is being corked.
  const [held, setHeld] = useState<BottleDraft | null>(null);
  const draft = live ?? held ?? undefined;
  const { capsule } = useCapsule(draft?.cap ?? '');
  const sent = useSent();
  const sealCtx = useSealCtx(us);
  const [sheet, setSheet] = useState<'paper' | 'sticker' | 'cork' | null>(null);
  const [busy, setBusy] = useState(false);
  const [away, setAway] = useState<{ note: SentNote; scene: boolean } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const old = draft?.photo;
  const oldSealed = draft?.photoSealed;
  const photoReady = useCallback((photo: PhotoRef) => {
    if (old && !oldSealed) quietly(blobs.remove(old.id));
    save({ photo: { ...photo, alt: '' }, photoSealed: null });
  }, [old, oldSealed, save]);
  const { busy: uploading, pick } = usePhotoUpload(photoReady);

  if (away) {
    return (
      <Screen title={away.scene ? 'Corking…' : 'Set adrift'} back={() => nav.back()}>
        {away.scene
          ? <Corking note={away.note} me={us.me} onDone={() => setAway({ ...away, scene: false })} />
          : <SentPanel note={away.note} us={us} />}
      </Screen>
    );
  }
  if (!draft) {
    return (
      <Screen title="A bottle">
        {loading ? <Skeleton variant="card" height={300} />
          : <EmptyState icon="🍃" title="That draft has drifted off" action={<Button onClick={() => nav.go(routes.fresh, { replace: true })}>Start a new one</Button>} />}
      </Screen>
    );
  }

  const isDrop = Boolean(draft.cap);
  const max = isDrop ? LIMITS.dropText : LIMITS.text;
  const counterFrom = isDrop ? LIMITS.dropText - 300 : LIMITS.counterFrom;
  const tooLong = draft.text.trimEnd().length > max;

  const remove = async (): Promise<void> => {
    if (canCork(draft)) {
      const sure = await confirmDialog({ title: 'Delete this draft?', body: "It can't be brought back.", confirmLabel: 'Delete', cancelLabel: 'Keep it', danger: true });
      if (!sure) return;
    }
    if (draft.photo && !draft.photoSealed) quietly(blobs.remove(draft.photo.id));
    await deleteDraft(id);
    nav.back();
  };
  const seal = async (rule: DraftRule): Promise<void> => {
    if (busy) return;
    setBusy(true);
    setHeld(draft);
    try {
      await flush();
      const final: BottleDraft = { ...draft, rule };
      const c = sealCtx();
      const result = await sealNote(id, final, c);
      if (!result.ok) {
        toast(PROBLEMS[result.problem], { tone: 'warn' });
        return;
      }
      setSheet(null);
      setAway({ note: { id: result.id, paper: draft.paper, sticker: draft.sticker ?? undefined, rule, ctx: c, label: defaultLabel(final, c), stash: Boolean(draft.idea) }, scene: true });
    } catch (err) {
      toast(sealErrorMessage(err), { tone: 'warn' });
    } finally {
      setBusy(false);
    }
  };
  const tuckIn = async (): Promise<void> => {
    if (busy || !capsule) return;
    const problem = validateDraft(draft, sealCtx());
    if (problem) {
      toast(PROBLEMS[problem], { tone: 'warn' });
      return;
    }
    setBusy(true);
    setHeld(draft);
    try {
      await flush();
      await dropIn(capsule, { text: draft.text, photo: draft.photo });
      await deleteDraft(id);
      sfx.play('place');
      haptics.medium();
      toast('Tucked in.');
      nav.go(routes.capsule(capsule.id), { replace: true });
    } catch (err) {
      toast(sealErrorMessage(err), { tone: 'warn' });
      setBusy(false);
    }
  };

  const idea = draft.idea;
  const title = isDrop ? capsule?.title ?? 'For the capsule' : draft.re ? `A bottle back to ${us.name}` : `A bottle for ${us.name}`;
  return (
    <Screen title={title} actions={<Menu label="Draft options" items={[{ label: 'Delete draft', danger: true, onSelect: () => void remove() }]} />}
      footer={(
        <div className="flex flex-col gap-2" data-keyboard={keyboard > 0 ? '' : undefined}>
          <div role="toolbar" aria-label="Dress the letter" className="flex items-center gap-1">
            {!isDrop && <Button variant="ghost" size="sm" onClick={() => setSheet('paper')} icon={Scroll}>Paper</Button>}
            {!isDrop && <Button variant="ghost" size="sm" onClick={() => setSheet('sticker')} icon={draft.sticker ? <Sticker id={draft.sticker} size={24} /> : StickerIcon}>Sticker</Button>}
            <Button variant="ghost" size="sm" loading={uploading} onClick={() => file.current?.click()} icon={ImagePlus}>Photo</Button>
            <input ref={file} type="file" accept="image/*" className="hidden" aria-label="Add a photo" tabIndex={-1}
              onChange={(ev) => { pick(ev.target.files?.[0]); ev.target.value = ''; }} />
          </div>
          <div className="flex items-end gap-2">
            {keyboard === 0 && <span aria-hidden="true" className="-mb-1 shrink-0"><OtterAvatar look={us.me.otter} size={52} mood={canCork(draft) ? 'excited' : 'calm'} /></span>}
            <Button className="flex-1" size="lg" disabled={!canCork(draft) || uploading || tooLong || (isDrop && !capsule)} loading={busy && isDrop}
              onClick={() => { if (isDrop) void tuckIn(); else { haptics.tap(); setSheet('cork'); } }}>{isDrop ? 'Tuck it in' : 'Cork it'}</Button>
          </div>
        </div>
      )}>
      <div className="flex flex-col gap-3" data-still={still ? '' : undefined}>
        {(draft.re || draft.from || idea) && (
          <div className="flex flex-wrap gap-2">
            {draft.re && <Chip icon={Reply} onClick={() => nav.go(routes.note(draft.re?.id ?? ''))}>In reply to “{draft.re.label}”</Chip>}
            {draft.from && <RefChip target={draft.from} />}
            {idea && <Chip icon="🏷️">Open when {idea.cond}</Chip>}
          </div>
        )}
        {idea?.starter && !idea.starterDismissed && (
          <Card variant="inset" padded="sm">
            <p className="font-display text-lg italic">{idea.starter}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => save({ text: draft.text.trim() ? `${idea.starter}\n${draft.text}` : `${idea.starter}\n`, idea: { ...idea, starterDismissed: true } })}>Start with this</Button>
              <Button size="sm" variant="ghost" onClick={() => save({ idea: { ...idea, starterDismissed: true } })}>I've got it</Button>
            </div>
          </Card>
        )}
        <PaperSheet paper={draft.paper} roomy>
          {draft.paper === 'postcard' && <span className="ub-stamp" aria-hidden="true">{draft.sticker && <Sticker id={draft.sticker} size={50} />}</span>}
          <TextArea label="Your letter" hideLabel minRows={8} maxRows={400} maxLength={max} value={draft.text} onChange={(text) => save({ text })} placeholder={pickLine(id, 'placeholder', PLACEHOLDERS)} />
          {draft.sticker && draft.paper !== 'postcard' && <span aria-hidden="true" className="mt-2 flex justify-end"><span className="rotate-6"><Sticker id={draft.sticker} size={72} /></span></span>}
        </PaperSheet>
        {draft.text.length >= counterFrom && <p className={`text-right text-sm font-bold ${tooLong ? 'text-bad' : 'text-ink-2'}`}>{draft.text.length.toLocaleString('en-US')} / {max.toLocaleString('en-US')}</p>}
        {draft.photo && (
          <PhotoSlot photo={draft.photo} onCaption={(alt) => { if (draft.photo) save({ photo: { ...draft.photo, alt } }); }}
            onRemove={() => { if (draft.photo && !draft.photoSealed) quietly(blobs.remove(draft.photo.id)); save({ photo: null, photoSealed: null }); }} />
        )}
      </div>

      <Sheet open={sheet === 'paper'} onClose={() => setSheet(null)} title="Pick a paper" size="half">
        <PaperPicker value={draft.paper} onPick={(paper) => { sfx.play('flip', { volume: 0.6 }); save({ paper }); setSheet(null); }} />
      </Sheet>
      <Sheet open={sheet === 'sticker'} onClose={() => setSheet(null)} title="Pick a sticker" description="It shows on the outside of the bottle too">
        <div className="flex flex-col gap-3 pb-2">
          <StickerGrid onPick={(sticker) => { sfx.play('pop', { volume: 0.6 }); haptics.tap(); save({ sticker }); setSheet(null); }} />
          <Button variant="ghost" onClick={() => { save({ sticker: null }); setSheet(null); }}>No sticker</Button>
        </div>
      </Sheet>
      {!isDrop && (
        <CorkSheet open={sheet === 'cork'} onClose={() => setSheet(null)} draftId={id} draft={draft} us={us} sent={sent} busy={busy} onSeal={(rule) => void seal(rule)}
          onChange={(p) => save({ ...(p.rule ? rulePatch(p.rule) : {}), ...(p.label !== undefined ? { label: p.label } : {}) })}
          onBrowse={() => { void flush().then(() => nav.go(routes.stash)); }} />
      )}
    </Screen>
  );
}
