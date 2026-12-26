// An open letter: the paper, then what the reader can do with it. Shown on /note/:id and inside the kit's sheet.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { Check, Heart, Reply, SmilePlus } from 'lucide-react';
import { blobs } from '@/core/sdk';
import { haptics, pulse, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, Card, Chip, Dialog, Menu, confirmDialog, cx, toast, type MenuItem } from '@/core/ui';
import { ReactionRow, RefChip, Sticker, isKept, useIsKept, useReactions } from '@/kits/us-common-kit';
import { sealErrorMessage } from '@/kits/us-seal-kit';
import { needsTellFirst } from './logic';
import { metaOf, noteRef, routes, type Bottle, type PhotoRef } from './model';
import { PaperSheet, onDay } from './Paper';
import { announceOpened, keepLetter, quietly, removeLetter, tellLater, unkeepLetter } from './store';
import { useReplies, useSent, type Us } from './useNotes';

const REACTIONS = ['❤️', '🥹', '😂', '🫂', '🔥', '🦦'];

export function LetterPhoto({ photo, from }: { photo: PhotoRef; from: string }): ReactElement {
  const [open, setOpen] = useState(false);
  const [broken, setBroken] = useState(false);
  const alt = photo.alt?.trim() || `Photo from ${from}`;
  if (broken) return <p className="mt-4 rounded-control border border-current/30 px-3 py-4 text-center text-sm">The photo needs a connection. {photo.alt}</p>;
  return (
    <>
      <button type="button" className="mt-4 block w-full overflow-hidden rounded-control" onClick={() => setOpen(true)} aria-label={`See the photo larger: ${alt}`}>
        <img src={blobs.url(photo.id)} alt={alt} width={photo.w} height={photo.h} onError={() => setBroken(true)} className="mx-auto block h-auto max-h-96 w-full object-cover" />
      </button>
      {photo.alt && <p className="mt-1 text-center text-sm" style={{ color: 'var(--ub-ink-soft)' }}>{photo.alt}</p>}
      <Dialog open={open} onClose={() => setOpen(false)} title={`From ${from}`} actions={<Button variant="secondary" onClick={() => setOpen(false)}>Close</Button>}>
        <img src={blobs.url(photo.id)} alt={alt} className="mx-auto block max-h-[60vh] w-auto max-w-full rounded-control" />
        {photo.alt && <p className="mt-2 text-center text-ink-2">{photo.alt}</p>}
      </Dialog>
    </>
  );
}

/** Only the paper. Nothing in a letter is ever cut short. */
export function LetterPaper({ e, author, fade, focus }: { e: Bottle; author: string; fade?: boolean; focus?: boolean }): ReactElement | null {
  const first = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focus) first.current?.focus({ preventScroll: true });
  }, [focus]);
  const body = e.body;
  if (!body) return null;
  const st = metaOf(e).st;
  const postcard = body.paper === 'postcard';
  return (
    <PaperSheet paper={body.paper} fade={fade}>
      {postcard && <span className="ub-stamp" aria-hidden={st ? undefined : 'true'}>{st && <Sticker id={st} size={50} />}</span>}
      <div ref={first} tabIndex={-1} data-letter className="ub-paper__text outline-none">{body.text}</div>
      {body.photo && <LetterPhoto photo={body.photo} from={author} />}
      <div className="mt-5 flex items-end justify-between gap-3">
        <div>
          <p className="font-display text-xl not-italic">{author}</p>
          <p className="text-sm not-italic" style={{ color: 'var(--ub-ink-soft)' }}>Written {onDay(e.createdAt)}</p>
        </div>
        {st && !postcard && <span className="-mb-1 rotate-6"><Sticker id={st} size={72} /></span>}
      </div>
    </PaperSheet>
  );
}

/** Reacting, replying and keeping show the writer it was opened. Asks once, then tells. */
export async function tellFirst(e: Bottle, name: string): Promise<boolean> {
  if (!needsTellFirst(e)) return true;
  const yes = await confirmDialog({
    title: `Let ${name} know?`, body: `Doing this shows ${name} you've opened it.`, confirmLabel: 'Yes, tell them', cancelLabel: 'Not now',
  });
  if (yes) await tellLater(e);
  return yes;
}

export function useLetterMenu(e: Bottle | undefined, after: () => void): MenuItem[] {
  if (!e?.body) return [];
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(e.body?.text ?? '');
      toast('Copied.');
    } catch {
      toast('Copying is blocked here. You can select the words instead.', { tone: 'warn' });
    }
  };
  return [
    ...(e.body.text ? [{ label: 'Copy the words', onSelect: () => void copy() }] : []),
    ...(e.mine ? [] : [{ label: 'Remove from my tin', danger: true, onSelect: () => void askToRemove(e, after) }]),
  ];
}
export async function askToRemove(e: Bottle, after?: () => void): Promise<void> {
  const sure = await confirmDialog({
    title: 'Remove this letter?', body: `It leaves your tin. You can put it back from settings for 30 days.${isKept(noteRef(e.id, e.label)) ? ' It also comes off the scrapbook for you both.' : ''}`,
    confirmLabel: 'Remove', cancelLabel: 'Leave it', danger: true,
  });
  if (!sure) return;
  const undo = await removeLetter(e);
  toast('Out of your tin.', { duration: 8000, action: { label: 'Undo', onClick: () => quietly(undo()) } });
  after?.();
}

/** The reader's letter with everything under it. `inSheet` leaves "Tell them now" to the kit's own button. */
export function ReaderLetter({ e, us, inSheet, onDone }: { e: Bottle; us: Us; inSheet?: boolean; onDone(): void }): ReactElement {
  const nav = useNav();
  const still = useReducedMotion();
  const sent = useSent();
  const replies = useReplies(e.id, sent);
  const target = noteRef(e.id, e.label);
  const kept = useIsKept(target);
  const [busy, setBusy] = useState(false);
  const [tilt, setTilt] = useState(false);
  const heart = useRef<HTMLSpanElement>(null);
  const secret = needsTellFirst(e);
  const menu = useLetterMenu(e, onDone);

  // The kit's sheet can tell the writer by itself, so the state is what counts, not which button did it.
  useEffect(() => {
    if (e.state === 'opened' && e.tellSender) quietly(announceOpened(e));
  }, [e]);

  const run = async (work: () => Promise<void>): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      await work();
    } catch (err) {
      toast(sealErrorMessage(err), { tone: 'warn' });
    } finally {
      setBusy(false);
    }
  };
  const toggleKeep = (): Promise<void> => run(async () => {
    if (kept) return unkeepLetter(e);
    if (!(await tellFirst(e, us.name))) return;
    if (!(await keepLetter(e))) {
      toast('This one stays in your tin.');
      return;
    }
    pulse(heart.current);
    setTilt(true);
    haptics.success();
    sfx.play('success', { volume: 0.4 });
  });

  return (
    <div className="flex flex-col gap-4" data-still={still ? '' : undefined} data-letter-view={e.id}>
      <p className="sr-only" role="status">{inSheet ? 'The letter is open' : ''}</p>
      <div className={cx(tilt && 'ub-tilt')} onAnimationEnd={() => setTilt(false)}><LetterPaper e={e} author={us.Name} fade={!still} focus /></div>

      {(e.body?.re || e.body?.from || replies.mine) && (
        <div className="flex flex-wrap gap-2">
          {e.body?.re && <Chip icon={Reply} onClick={() => nav.go(routes.note(e.body?.re?.id ?? ''))}>In reply to “{e.body.re.label}”</Chip>}
          {e.body?.from && <RefChip target={e.body.from} />}
          {replies.mine && <Chip icon="💌" onClick={() => nav.go(routes.note(replies.mine ?? ''))}>You sent a bottle back</Chip>}
        </div>
      )}

      {secret && (
        <Card variant="inset" padded="sm" className="flex flex-wrap items-center justify-between gap-2">
          <p className="min-w-40 flex-1 text-sm font-bold">Only you know you've opened this.</p>
          {!inSheet && <Button size="sm" variant="secondary" disabled={busy} onClick={() => void run(() => tellLater(e))}>Tell {us.name}</Button>}
        </Card>
      )}

      {secret
        ? <div><Button size="sm" variant="secondary" icon={SmilePlus} disabled={busy} onClick={() => void run(async () => { await tellFirst(e, us.name); })}>React</Button></div>
        : <ReactionRow target={target} palette={REACTIONS} />}

      <Button block icon={Reply} disabled={busy} onClick={() => void run(async () => { if (await tellFirst(e, us.name)) nav.go(routes.reply(e.id)); })}>Reply with a bottle</Button>
      <div className="flex items-center gap-2">
        <Button className="flex-1" variant="secondary" aria-pressed={kept} disabled={busy} onClick={() => void toggleKeep()}
          icon={<span ref={heart} className="inline-flex"><Heart size={18} aria-hidden="true" fill={kept ? 'currentColor' : 'none'} className={kept ? 'text-accent' : undefined} /></span>}>
          {kept ? 'Kept' : 'Keep'}
        </Button>
        <Button className="flex-1 px-1 whitespace-nowrap" variant="ghost" onClick={onDone}>Tuck away</Button>
        {inSheet && <Menu label="More for this letter" items={menu} />}
      </div>
    </div>
  );
}

/** My own letter: my words and what came back. */
export function WriterLetter({ e, us, line, onTakeBack }: { e: Bottle; us: Us; line: string; onTakeBack?(): void }): ReactElement {
  const nav = useNav();
  const still = useReducedMotion();
  const sent = useSent();
  const replies = useReplies(e.id, sent);
  const target = noteRef(e.id, e.label);
  const { theirs } = useReactions(target);
  const wasOpen = useRef(e.state === 'opened');
  const [popped, setPopped] = useState(false);
  useEffect(() => {
    if (e.state === 'opened' && !wasOpen.current) setPopped(true);
    wasOpen.current = e.state === 'opened';
  }, [e.state]);
  return (
    <div className="flex flex-col gap-4" data-still={still ? '' : undefined}>
      <LetterPaper e={e} author={us.me.name} />
      <p className={cx('flex items-center justify-center gap-1.5 text-center font-bold text-ink-2', popped && 'ub-pop')} data-author-line>
        {e.state === 'opened' && <Check size={18} aria-hidden="true" />}{line}
      </p>
      {(e.body?.re || e.body?.from || replies.theirs) && (
        <div className="flex flex-wrap gap-2">
          {e.body?.re && <Chip icon={Reply} onClick={() => nav.go(routes.note(e.body?.re?.id ?? ''))}>In reply to “{e.body.re.label}”</Chip>}
          {e.body?.from && <RefChip target={e.body.from} />}
          {replies.theirs && <Chip icon="💌" onClick={() => nav.go(routes.note(replies.theirs ?? ''))}>A bottle came back</Chip>}
        </div>
      )}
      {(e.state === 'opened' || theirs) && <ReactionRow target={target} palette={REACTIONS} />}
      {onTakeBack && <Button block variant="ghost" onClick={onTakeBack}>Take it back</Button>}
    </div>
  );
}
