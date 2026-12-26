// The message box and everything that can go into it (spec 3.2).
import { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, MouseEvent, PointerEvent, ReactElement, Ref } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUp, Check, Ear, Image as ImageIcon, Plus, Smile, Sticker as StickerIcon, X } from 'lucide-react';
import { haptics, useReducedMotion } from '@/core/fx';
import { newId, now } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { IconButton, Menu, TextArea, toast } from '@/core/ui';
import { RefChip, STICKERS } from '@/kits/us-common-kit';
import { PHOTOS_MAX, TEXT_COUNTER_FROM, TEXT_MAX } from '../model';
import type { QuickTapId } from '../model';
import { t } from '../content/copy';
import { composer, useComposing } from '../data/composer';
import { background, people } from '../data/env';
import { SETTING } from '../data/live';
import { outbox } from '../data/outbox';
import { earOpen, saveEdit, sendSticker, sendTap, sendWords } from '../data/send';
import { shrinkPhoto } from '../data/shrink';
import { threadStore } from '../data/thread';
import { canEdit, canSaveEdit } from '../logic/edit';
import { cleanText, overBy } from '../logic/preview';
import { QuickTapTray } from './QuickTapTray';
import { ReplyBar } from './Quote';
import { StickerSheet } from './StickerSheet';

export interface ComposerHandle { focus(): void; pickPhotos(): void }

const fine = (): boolean => typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches;
/** After a send the Send button turns into Stickers under the same finger: a second quick tap means nothing. Counted from
    the moment Stickers stands there, so a slow phone that shows it late forgives a late tap. */
const SAME_FINGER_MS = 450;
/** Keep the keyboard up: pressing a button must not take the focus out of the box. */
const keepFocus = (e: PointerEvent): void => e.preventDefault();

export function Composer({ ref, me, partner, empty, onTyping, onSent, onEar }: {
  ref: Ref<ComposerHandle>;
  me: Member;
  partner: Member | null;
  /** nothing in the thread yet: the tray waves at me once */
  empty: boolean;
  onTyping(text: string): void;
  /** something left the box: 'pop' and scroll down */
  onSent(): void;
  onEar(): void;
}): ReactElement {
  const box = useComposing();
  const reduced = useReducedMotion();
  const [tray] = useMySetting<boolean>(SETTING.tray, true);
  const [stickers, setStickers] = useState(false);
  const [reading, setReading] = useState(0);
  const area = useRef<HTMLTextAreaElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const enterSends = useMemo(fine, []);
  const store = composer();
  const { text, replyTo, share, editing, photos } = box;

  useImperativeHandle(ref, () => ({
    focus: () => {
      const el = area.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      el.setSelectionRange(el.value.length, el.value.length);
    },
    pickPhotos: () => files.current?.click(),
  }), []);

  const original = replyTo ? threadStore().get(replyTo.id) : undefined;
  const target = editing ? threadStore().get(editing.id) : undefined;
  const words = cleanText(text);
  const loaded = photos.length > 0 || share !== null;
  // Only words that were put here by something else can be too long (a draft, a starter, an edit that came back).
  const over = overBy(text);
  const canSend = over === 0 && (editing ? !target || canSaveEdit(target.d, text) : words.length > 0 || loaded);
  const calm = !text && !loaded && !editing;

  const change = (value: string): void => {
    store.set({ text: value });
    onTyping(editing ? '' : value);
  };

  const sentAt = useRef(-Infinity);
  const isSend = canSend || editing !== null || over > 0 || STICKERS.length === 0;
  useEffect(() => {
    if (isSend) return;
    const frame = requestAnimationFrame(() => {
      sentAt.current = performance.now();
    });
    return () => cancelAnimationFrame(frame);
  }, [isSend]);
  const sending = useRef(false);
  const submit = async (): Promise<void> => {
    if (!canSend || reading > 0 || sending.current) return;
    if (editing) {
      onTyping('');
      if (!target || !canEdit(target, people().me.id, now())) {
        store.editBecomesDraft();
        toast(t('edit.closed'));
        return;
      }
      store.endEdit();
      await saveEdit(target, text);
      return;
    }
    if (photos.length) {
      // Storing them takes a moment, and the box stays full until it is done: once is enough.
      sending.current = true;
      const taken = await outbox().add({
        files: photos.map(({ full, thumb, w, h }) => ({ full, thumb, w, h })),
        ...(words ? { text: words } : {}), ...(replyTo ? { replyTo } : {}), ...(earOpen() ? { inEar: true } : {}),
      }).finally(() => {
        sending.current = false;
      });
      if (!taken) {
        toast(t('photo.outboxFull'));
        return;
      }
      sentAt.current = performance.now();
      store.clear();
      onTyping('');
      onSent();
      // A message holds photos or a shared thing, not both: the shared one goes on its own, right behind.
      if (share) await sendWords({ text: '', share });
      return;
    }
    sentAt.current = performance.now();
    store.clear();
    onTyping('');
    onSent();
    await sendWords({ text: words, share, replyTo });
  };
  const send = (): void => background('sending', submit());
  const openStickers = (e: MouseEvent): void => {
    // `timeStamp` is when the finger came down on the screen, not when this phone got round to it; a keyboard has no finger.
    if (e.detail === 0 || (e.detail === 1 && e.timeStamp - sentAt.current > SAME_FINGER_MS)) setStickers(true);
  };

  const tap = (id: QuickTapId): void => {
    store.set({ replyTo: null });
    onSent();
    background('sending a tap', sendTap(id, replyTo).then(({ quietWave }) => {
      if (quietWave) toast(t('wave.quiet'), { duration: 6000 });
    }));
  };
  const stick = (id: string): void => {
    store.set({ replyTo: null });
    onSent();
    background('sending a sticker', sendSticker(id, replyTo));
  };

  const stage = async (e: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const chosen = [...(e.target.files ?? [])];
    e.target.value = '';
    if (!chosen.length) return;
    if (editing) store.endEdit();
    const room = PHOTOS_MAX - store.get().photos.length;
    if (chosen.length > room) toast(t('photo.tooMany'));
    const take = chosen.slice(0, Math.max(0, room));
    setReading((n) => n + take.length);
    let unreadable = false;
    for (const file of take) {
      try {
        const shrunk = await shrinkPhoto(file);
        const now = store.get().photos;
        if (now.length < PHOTOS_MAX) store.set({ photos: [...now, { ...shrunk, key: newId(), url: URL.createObjectURL(shrunk.thumb) }] });
      } catch (error) {
        console.warn('us-chat: could not read a photo', error);
        unreadable = true;
      }
      setReading((n) => n - 1);
    }
    if (unreadable) toast(t('photo.unreadable'));
  };

  return (
    <div className="us-chat-composer flex flex-col gap-2">
      {editing ? (
        <div className="flex items-center justify-between rounded-control bg-surface-2 pl-3.5">
          <span className="text-sm font-extrabold text-ink">{t('composer.editing')}</span>
          <button type="button" aria-label={t('composer.cancelEdit')} className="grid size-11 place-items-center text-ink-2" onClick={() => store.endEdit()}>
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
      ) : null}
      {replyTo ? <ReplyBar r={replyTo} live={original} author={replyTo.by === me.id ? me : partner} onCancel={() => store.set({ replyTo: null })} /> : null}
      {!editing && (loaded || reading > 0) ? (
        <div className="scrollbar-none -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 pt-2" role="group" aria-label="Attached">
          {photos.map((p, i) => (
            <div key={p.key} className="relative shrink-0">
              <img src={p.url} alt={`Photo ${i + 1} of ${photos.length}, ready to send`} className="size-16 rounded-xl object-cover" />
              <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => store.dropPhoto(p.key)} className="absolute -right-3.5 -top-3.5 grid size-11 place-items-center">
                <span className="grid size-6 place-items-center rounded-pill bg-ink text-bg"><X className="size-4" strokeWidth={3} aria-hidden="true" /></span>
              </button>
            </div>
          ))}
          {reading > 0 ? <div role="status" aria-label={t('composer.reading')} className="grid size-16 shrink-0 animate-pulse place-items-center rounded-xl bg-surface-2 text-ink-2"><ImageIcon className="size-6" aria-hidden="true" /></div> : null}
          {share ? (
            <div className="flex min-w-0 shrink-0 items-center">
              <RefChip target={share} />
              <button type="button" aria-label={`Remove ${share.title}`} className="grid size-11 place-items-center text-ink-2" onClick={() => store.set({ share: null })}><X className="size-5" aria-hidden="true" /></button>
            </div>
          ) : null}
        </div>
      ) : null}
      <AnimatePresence initial={false}>
        {calm && tray && reading === 0 ? (
          <motion.div
            key="tray" className="-mx-4 overflow-hidden" initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduced ? { opacity: 1 } : { height: 'auto', opacity: 1 }} exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0, marginBottom: -8 }} transition={{ duration: 0.18 }}
          >
            <QuickTapTray onTap={tap} invite={empty} waves={partner !== null} />
          </motion.div>
        ) : null}
      </AnimatePresence>
      <div className="us-chat-write">
        <Menu
          label={t('composer.attach')} icon={Plus}
          items={[
            { label: 'Photos', icon: ImageIcon, onSelect: () => files.current?.click() },
            STICKERS.length > 0 && { label: 'Sticker', icon: StickerIcon, onSelect: () => setStickers(true) },
            partner !== null && { label: 'Ask for an ear', icon: Ear, onSelect: onEar },
          ]}
        />
        <TextArea
          ref={area} className="us-chat-words" label={editing ? 'Edit your message' : partner ? t('composer.placeholder', { name: partner.name }) : t('composer.placeholderSolo')} hideLabel
          placeholder={partner ? t('composer.placeholder', { name: partner.name }) : t('composer.placeholderSolo')}
          value={text} onChange={change} minRows={1} maxRows={5} maxLength={TEXT_MAX} showCount={text.length >= TEXT_COUNTER_FROM}
          hint={over > 0 ? t('composer.tooLong', { n: over }) : editing && target && !canSaveEdit(target.d, text) ? t('composer.emptyEdit') : undefined}
          onSubmit={send} submitOnEnter={enterSends} autoCapitalize="sentences"
          onBlur={() => {
            onTyping('');
            store.flush();
          }}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return;
            if (editing) store.endEdit();
            else if (replyTo) store.set({ replyTo: null });
          }}
        />
        {isSend ? (
          <motion.div key="send" initial={reduced ? false : { scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', duration: 0.25, bounce: 0.4 }} onPointerDown={keepFocus}>
            <IconButton
              label={editing ? t('composer.saveEdit') : t('composer.send')} icon={editing ? Check : ArrowUp} variant="solid" disabled={!canSend || reading > 0}
              onClick={() => {
                haptics.tap();
                send();
              }}
            />
          </motion.div>
        ) : <IconButton label="Stickers" icon={Smile} onClick={openStickers} />}
      </div>
      <input ref={files} type="file" accept="image/*" multiple hidden data-testid="photo-input" onChange={(e) => background('reading photos', stage(e))} />
      <StickerSheet open={stickers} onClose={() => setStickers(false)} onPick={stick} />
    </div>
  );
}
