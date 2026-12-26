// The card I am holding and the ways to finish it (spec 3.4).
import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Camera, Check, CloudOff, ImageIcon } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Badge, Button, Skeleton, TextArea, cx } from '@/core/ui';
import { CardMenu } from '@/kits/party-deck-kit';
import { BecauseInput, HostLine, PromptCard } from '@/kits/party-stage-kit';
import { NOTE_MAX, type How } from '../game';
import type { Draft } from '../model';
import { deckOf, type Face, type Shown } from '../parts/cards';
import { ruleLine } from '../textCheck';
import type { Compose } from './useCompose';

export const PRIMARY: Record<How, string> = { aloud: 'Said it', typed: 'Send', did: 'Did it', text: 'Send', photo: 'Send photo', report: 'Did it' };

function linkLabel(how: How, draft: Draft, card: Face): string {
  switch (how) {
    case 'typed': return 'Type it instead';
    case 'aloud': return draft.setting === 'apart' ? 'Said it on a call' : 'Said it out loud';
    case 'did': return 'Did it, no photo';
    case 'photo': return 'Add a photo';
    case 'text': return 'Write it after all';
    case 'report': return card.apart?.via === 'photo' ? 'Did it, no photo' : 'Did it my own way';
  }
}

function PhotoPicker({ compose }: { compose: Compose }) {
  const camera = useRef<HTMLInputElement>(null);
  const album = useRef<HTMLInputElement>(null);
  const pick = (input: HTMLInputElement) => { const file = input.files?.[0]; input.value = ''; if (file) compose.setFile(file); };
  return (
    <div className="flex flex-col gap-3">
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden aria-label="Take a photo" onChange={(e) => pick(e.currentTarget)} />
      <input ref={album} type="file" accept="image/*" hidden aria-label="Choose a photo" data-photo-input="" onChange={(e) => pick(e.currentTarget)} />
      {compose.photo ? (
        <div className="flex flex-col gap-2">
          <img src={compose.photo} alt="Your photo, not sent yet" className="max-h-72 w-full rounded-[1rem] bg-surface-2 object-contain" />
          <Button variant="ghost" size="sm" className="self-center" onClick={() => compose.setFile(undefined)}>Retake</Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" className="flex-1 whitespace-nowrap" icon={Camera} onClick={() => camera.current?.click()}>Take a photo</Button>
          <Button variant="secondary" className="flex-1 whitespace-nowrap" icon={ImageIcon} onClick={() => album.current?.click()}>Choose a photo</Button>
        </div>
      )}
    </div>
  );
}

function Editor({ compose, card, draft }: { compose: Compose; card: Face; draft: Draft }) {
  const { how, verdict, check } = compose;
  const typed = compose.text.trim() !== '';
  const met = how === 'text' && check !== undefined && typed && verdict.ok;
  const ticked = useRef(met);
  useEffect(() => {
    if (met && !ticked.current) { sfx.play('tick'); haptics.light(); }
    ticked.current = met;
  }, [met]);
  if (how === 'photo') return <PhotoPicker compose={compose} />;
  if (how === 'report') {
    return <BecauseInput label="A line about it, if you like" value={compose.text} onChange={compose.setText} max={NOTE_MAX}
      placeholder={draft.bottle ? 'How did it go?' : card.apart?.prompt ?? 'How did it go?'} />;
  }
  if (how !== 'typed' && how !== 'text') return null;
  return (
    <div className="flex flex-col gap-2">
      {check ? <p className="text-sm font-semibold text-ink-2">{ruleLine(check)}</p> : null}
      <TextArea label={how === 'typed' ? 'Your answer' : 'Your words'} hideLabel value={compose.text} onChange={compose.setText} minRows={3}
        placeholder={how === 'typed' ? 'Say it your way' : 'Off you go'}
        error={compose.left < 0 ? 'That answer is a little long. 280 characters at most.' : undefined} />
      <div className="flex min-h-6 items-start justify-between gap-3 text-sm">
        <p role="status" data-hint={met ? 'good' : 'open'} className={cx('flex items-center gap-1.5 font-semibold', met ? 'text-good' : 'text-ink-2')}>
          {met ? <Check size={16} strokeWidth={3} aria-hidden="true" /> : null}
          {met ? verdict.hint || 'That works.' : check ? verdict.hint : ''}
        </p>
        <p className="nums flex-none text-ink-3"><span className="sr-only">Characters left: </span>{compose.left}</p>
      </div>
    </div>
  );
}

function Saved({ draft, compose, sending }: { draft: Draft; compose: Compose; sending: boolean }) {
  const { ready } = draft;
  if (!ready) return null;
  return (
    <div className="flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card">
      {ready.text ? <p className="whitespace-pre-line text-[1.0625rem] font-semibold leading-snug [overflow-wrap:anywhere]">{ready.text}</p>
        : <Badge tone="good">{ready.how === 'photo' ? 'Photo ready' : ready.how === 'aloud' ? 'Said it out loud' : 'Did it'}</Badge>}
      {sending ? <p role="status" className="text-sm text-ink-2">Sending…</p> : (
        <>
          <p role="status" className="flex items-start gap-2 text-sm font-semibold text-ink-2">
            <CloudOff size={18} aria-hidden="true" className="mt-0.5 flex-none" />Saved here. It will send when you're back online.
          </p>
          {ready.how === 'photo' ? null : <Button variant="ghost" size="sm" className="self-start" onClick={() => void compose.reopen()}>Change it</Button>}
        </>
      )}
    </div>
  );
}

export interface CardInHandProps {
  draft: Draft;
  shown: Shown;
  compose: Compose;
  line: string | null;
  entrance: 'deal' | 'slide';
  sending: boolean;
  onRetired: () => void;
  onSwap: () => void;
  onRetry: () => void;
}

export function CardInHand({ draft, shown, compose, line, entrance, sending, onRetired, onSwap, onRetry }: CardInHandProps) {
  const still = useReducedMotion();
  const card = shown.is === 'card' ? shown.card : null;
  const kind = draft.kind === 'share' ? 'Share' : 'Dare';
  // Both when a card has both: the way to do it sitting down is always in view.
  const note = [card?.props && `You'll need: ${card.props}.`, card?.alt && `Or, staying put: ${card.alt}`].filter(Boolean).join(' ') || undefined;
  const enter = still ? { opacity: 0 } : entrance === 'slide' ? { opacity: 0, x: 120, rotate: 3 } : { opacity: 0, y: 90, rotateX: 65, scale: 0.92 };
  const leave = still ? { opacity: 0 } : { opacity: 0, x: -160, rotate: -5 };
  return (
    <div className="flex flex-col gap-4">
      {line ? <HostLine text={line} /> : null}
      <p aria-live="polite" className="sr-only">{card ? `${kind}: ${card.text}${note ? ` ${note}` : ''}` : ''}</p>
      <div style={{ perspective: 900 }}>
        <AnimatePresence mode="wait" initial={!still}>
          <motion.div key={draft.cardId} data-card={draft.cardId} data-kind={draft.kind} initial={enter} animate={{ opacity: 1, x: 0, y: 0, rotate: 0, rotateX: 0, scale: 1 }}
            exit={leave} transition={{ duration: still ? 0.12 : entrance === 'slide' ? 0.18 : 0.26, ease: 'easeOut' }}>
            {shown.is === 'error' ? (
              <div className="flex flex-col items-start gap-3 rounded-card bg-surface p-5 shadow-card">
                <p className="font-semibold">The deck would not open. Try again.</p>
                <Button size="sm" variant="secondary" onClick={onRetry}>Try again</Button>
              </div>
            ) : card ? (
              <PromptCard size="lg" text={card.text} eyebrow={draft.bottle ? 'A bottle washed up' : kind} note={note}
                depth={draft.kind === 'share' && !draft.bottle ? card.depth : undefined}
                actions={<CardMenu deck={deckOf(draft.kind)} cardId={draft.cardId} onRetired={onRetired} />} />
            ) : <Skeleton className="h-52 rounded-card" />}
          </motion.div>
        </AnimatePresence>
      </div>
      {card && draft.ready ? <Saved draft={draft} compose={compose} sending={sending} /> : null}
      {card && !draft.ready ? (
        <>
          <Editor compose={compose} card={card} draft={draft} />
          <div className="flex flex-wrap items-center justify-center gap-x-1">
            {[compose.options.primary, ...compose.options.others].filter((h) => h !== compose.how).map((h) => (
              <Button key={h} variant="ghost" size="sm" disabled={compose.uploading}
                onClick={() => { if (h === 'aloud' || h === 'did') void compose.submit(h); else compose.setHow(h); }}>
                {linkLabel(h, draft, card)}
              </Button>
            ))}
            <Button variant="ghost" size="sm" disabled={compose.uploading} onClick={onSwap}>Swap for a {draft.kind === 'share' ? 'dare' : 'share'}</Button>
          </div>
        </>
      ) : null}
    </div>
  );
}
