// One ripple, from either side of the water (spec 3.2). Used in "For you" and on the ripple's own screen.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { Clock3, MessageCircle } from 'lucide-react';
import { useNav } from '@/core/nav';
import { blobs, now, useConnection } from '@/core/sdk';
import { Button, Card, OtterAvatar, Sheet, cx, promptDialog, toast } from '@/core/ui';
import { SyncWave, useIsKept } from '@/kits/us-common-kit';
import { answerRipple, canChat, keepPhoto, openChat, setNote, takeBack } from './actions';
import { answerScene, soloScene, type Scene } from './anims';
import { ANSWERS, COPY, DEFAULT_ANSWERS, RIPPLES, fill } from './catalog';
import { NOTE_MAX } from './constants';
import { useRaft } from './hooks';
import { rippleRef } from './refs';
import { canAnswer, canTakeBack, phaseOf } from './ripples';
import { Performer, useStage } from './Stage';
import type { AnswerKind, Ripple, Row } from './types';

const isBuiltin = (kind: Ripple['kind']): kind is keyof typeof RIPPLES => kind in RIPPLES;

/** "Sam could use a hug." */
export function receiverLine(r: Ripple, name: string): string {
  if (isBuiltin(r.kind)) return fill(RIPPLES[r.kind].receiver, { name });
  return fill(r.kind === 'care' ? COPY.careReceiver : COPY.customReceiver, { name, label: r.label });
}
export function answersFor(r: Ripple): { kind: AnswerKind; label: string; emoji: string }[] {
  const def = isBuiltin(r.kind) ? RIPPLES[r.kind] : null;
  return (def?.answers ?? DEFAULT_ANSWERS)
    .filter((kind) => kind !== 'chat' || canChat())
    .map((kind) => ({ kind, emoji: ANSWERS[kind].emoji, label: kind === 'chat' ? (def?.chat ?? ANSWERS.chat.chip) : ANSWERS[kind].chip }));
}
/** The sender's one status line. It never says whether the ripple was opened. */
export function statusLine(r: Ripple, partnerName: string, at: number): string {
  if (r.answer) return fill(ANSWERS[r.answer.kind].sender, { name: partnerName });
  if (phaseOf(r, at) === 'pending') return fill(r.kind === 'night' ? COPY.statusEvening : COPY.statusMorning, { name: partnerName });
  return COPY.statusLive;
}

export async function askForWords(me: string, id: string, current?: string): Promise<void> {
  const words = await promptDialog({ title: COPY.addWords, label: 'Your words', initialValue: current ?? '', maxLength: NOTE_MAX, confirmLabel: 'Add', required: false });
  if (words !== null && words !== undefined && !setNote(me, id, words)) toast(COPY.wordsLate, { key: 'us-ripples.pace' });
}

export function Photo({ r, name }: { r: Ripple; name: string }): ReactElement | null {
  const [open, setOpen] = useState(false);
  const [lost, setLost] = useState(false);
  const { online } = useConnection();
  // A photo that failed without a signal gets another go by itself as soon as there is one.
  useEffect(() => {
    if (online) setLost(false);
  }, [online]);
  if (!r.photo) return null;
  const alt = r.note ?? `Photo from ${name}`;
  if (lost) {
    return (
      <div className="flex flex-col items-center gap-1 rounded-control bg-surface-2 p-4 text-center text-sm text-ink-2">
        <p>{online ? COPY.photoLost : COPY.photoOffline}</p>
        <Button size="sm" variant="ghost" onClick={() => setLost(false)}>Try again</Button>
      </div>
    );
  }
  return (
    <>
      <button type="button" aria-label={`Open photo: ${alt}`} className="block w-full overflow-hidden rounded-control bg-surface-2" onClick={() => setOpen(true)}>
        <img src={blobs.url(r.photo.id)} alt={alt} width={r.photo.w} height={r.photo.h} onError={() => setLost(true)} className="max-h-60 w-full object-cover" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} label={alt} size="full" padded={false}>
        <div className="grid min-h-full place-items-center p-3">
          <img src={blobs.url(r.photo.id)} alt={alt} className="max-h-[78dvh] max-w-full rounded-control object-contain" />
        </div>
      </Sheet>
    </>
  );
}

export function RippleCard({ row, detail = false, autoplay = true, onAnswer }: {
  row: Row<Ripple>;
  /** the ripple's own screen: no card around it, room for the sender's actions */
  detail?: boolean;
  /** play the arrival animation once when the card first shows */
  autoplay?: boolean;
  /** the Pond performs the answer on its own strip */
  onAnswer?: (scene: Scene) => void;
}): ReactElement | null {
  const raft = useRaft();
  const { me, partner } = raft;
  const stage = useStage();
  const r = row.data;
  const mine = r.from === me.id;
  const played = useRef(false);
  const { perform } = stage;
  useEffect(() => {
    if (played.current || !autoplay) return;
    played.current = true;
    // On its own screen the sound belongs to the card; in the list the Pond already played it.
    perform(mine && r.answer ? { ...answerScene(r.answer.kind, 'left'), right: undefined } : soloScene(r.anim, 'left'), detail ? 0.7 : 0);
  }, [autoplay, detail, mine, perform, r.anim, r.answer]);

  if (!partner) return null;
  const answer = (kind: AnswerKind): void => {
    if (!answerRipple(raft, row, kind)) return;
    const scene = answerScene(kind, 'left');
    if (onAnswer) onAnswer(scene);
    else perform({ ...scene, right: undefined, left: scene.right });
  };
  const small = Boolean(r.answer) && !detail && !mine;

  const body = (
    <>
      <div className={cx('flex items-center gap-3', small && 'opacity-80')}>
        {small ? <OtterAvatar look={partner.otter} size={36} animated={false} /> : <Performer member={mine ? me : partner} side="left" size={detail ? 84 : 56} playing={stage.playing} mood="happy" />}
        <div className="min-w-0 flex-1">
          <p className={cx('font-display font-semibold leading-snug text-ink', detail ? 'text-xl' : small ? 'text-base' : 'text-lg')}>
            <span aria-hidden="true">{r.emoji} </span>
            {mine ? r.label : receiverLine(r, partner.name)}
          </p>
          {r.note ? <p className="mt-0.5 text-ink-2 [overflow-wrap:anywhere]">“{r.note}”</p> : null}
          {mine ? <Status r={r} name={partner.name} pending={row.pending === true} /> : null}
          {!mine && r.answer ? <p className="mt-0.5 text-sm font-bold text-ink-2">{ANSWERS[r.answer.kind].result}</p> : null}
        </div>
      </div>
      <Photo r={r} name={mine ? me.name : partner.name} />
      {!mine && !r.answer && canAnswer(r, me.id, now()) ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label={`Answer ${partner.name}`}>
          {answersFor(r).map((a) => <Button key={a.kind} size="sm" variant="secondary" icon={a.emoji} onClick={() => answer(a.kind)}>{a.label}</Button>)}
        </div>
      ) : null}
      {r.answer ? <After row={row} mine={mine} small={small} /> : null}
      {mine && detail && canTakeBack(r, me.id, now()) ? <SenderActions row={row} /> : null}
      {r.photo ? <KeepPhoto row={row} /> : null}
    </>
  );
  if (detail) return <div className="flex flex-col gap-4">{body}</div>;
  return <Card padded="sm" variant={small ? 'flat' : 'raised'} className={cx('flex flex-col', small ? 'gap-0' : 'gap-3')}>{body}</Card>;
}

function Status({ r, name, pending }: { r: Ripple; name: string; pending: boolean }): ReactElement {
  return (
    <p className="mt-0.5 flex items-center gap-1.5 text-sm font-bold text-ink-2">
      {phaseOf(r, now()) === 'pending' ? <Clock3 className="size-4 shrink-0" aria-hidden="true" /> : null}
      <span>{statusLine(r, name, now())}</span>
      <SyncWave pending={pending} />
    </p>
  );
}

function After({ row, mine, small }: { row: Row<Ripple>; mine: boolean; small: boolean }): ReactElement | null {
  const { data: r, id } = row;
  const squeeze = r.answer?.kind === 'squeeze';
  const nav = useNav();
  if (!squeeze && (mine || !canChat())) return null;
  return (
    <div className={cx('flex flex-wrap', small ? '-mb-2 ml-9' : 'gap-2')}>
      {squeeze ? <Button size="sm" variant="ghost" icon="🐾" onClick={() => nav.go('/squeeze')}>{COPY.holdPawsNow}</Button> : null}
      {!mine && canChat() ? <Button size="sm" variant="ghost" icon={MessageCircle} onClick={() => openChat(id, r)}>Tell me more</Button> : null}
    </div>
  );
}

function SenderActions({ row }: { row: Row<Ripple> }): ReactElement {
  const { me } = useRaft();
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="secondary" onClick={() => void askForWords(me.id, row.id, row.data.note)}>{row.data.note ? 'Change the words' : COPY.addWords}</Button>
      <Button size="sm" variant="ghost" onClick={() => { if (takeBack(row, me)) toast(COPY.tookBack); }}>{COPY.takeBack}</Button>
    </div>
  );
}

function KeepPhoto({ row }: { row: Row<Ripple> }): ReactElement {
  const kept = useIsKept(rippleRef(row.id, row.data)) || row.data.kept === true;
  if (kept) return <p className="text-sm font-bold text-ink-2">🪵 {COPY.keptPhoto}</p>;
  const onKeep = async (): Promise<void> => {
    const result = await keepPhoto(row);
    if (result !== 'kept') toast(result === 'offline' ? COPY.keepOffline : COPY.keepFailed, { tone: 'warn', key: 'us-ripples.keep' });
  };
  return <div><Button size="sm" variant="ghost" icon="🪵" onClick={() => void onKeep()}>{COPY.keepPhoto}</Button></div>;
}
