// My half of a Year Capsule before it opens: writing, soft wax, then no peeking.
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { ImagePlus } from 'lucide-react';
import { blobs, now, useConnection } from '@/core/sdk';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button, Card, OtterAvatar, Screen, Skeleton, TextArea, confirmDialog, toast } from '@/core/ui';
import { sealErrorMessage, useSealedPair } from '@/kits/us-seal-kit';
import { canSealHalf, halfState, hasAnswer, openInstant, type Season } from './capsule';
import { announceHalf, startYear } from './capsuleStore';
import { CAPSULE_LINES } from './copy';
import { hasInk, pickLine } from './logic';
import { LIMITS, PARTS, type CapsuleHalf, type CapsuleRow, type PhotoRef, type PromptKey } from './model';
import { dayWord } from './Paper';
import { PhotoSlot } from './PaperPicker';
import { PROMPT_SET_1 } from './prompts';
import { quietly } from './store';
import { dayDiff } from './time';
import { TinArt } from './TinArt';
import { usePhotoUpload } from './usePhoto';
import { useTick, type Us } from './useNotes';

const BLANK: CapsuleHalf = { v: 1, set: 1, answers: {} };
const cleanHalf = (h: CapsuleHalf): CapsuleHalf => ({
  v: 1, set: 1, answers: Object.fromEntries(Object.entries(h.answers).filter(([, a]) => hasInk(a)).map(([k, a]) => [k, (a ?? '').trimEnd()])), ...(h.photo ? { photo: h.photo } : {}),
});

export function YearHalf({ c, us, recorded, season }: { c: CapsuleRow; us: Us; recorded: boolean; season?: Season }): ReactElement {
  const still = useReducedMotion();
  const { online } = useConnection();
  const openAt = openInstant(c);
  const pair = useSealedPair<CapsuleHalf>(PARTS, c.id, { rule: { type: 'at', when: openAt } });
  const { state } = pair;
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState<CapsuleHalf | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  useTick();
  const stage = halfState(state.mine, now());
  const writing = stage === 'none' || (editing && stage === 'soft');
  const half = text ?? (editing ? state.mine?.body : state.draft) ?? BLANK;

  useEffect(() => {
    if (!recorded && season && online) quietly(startYear(season));
  }, [recorded, season, online]);

  const { saveDraft } = pair;
  const change = useCallback((next: CapsuleHalf): void => {
    setText(next);
    if (!editing) saveDraft(next);
  }, [editing, saveDraft]);
  const photoReady = useCallback((photo: PhotoRef) => {
    change({ ...half, photo: { ...photo, alt: '' } });
  }, [change, half]);
  const { busy: uploading, pick } = usePhotoUpload(photoReady);
  const answer = (key: PromptKey, value: string): void => change({ ...half, answers: { ...half.answers, [key]: value } });

  const seal = async (): Promise<void> => {
    if (busy || !hasAnswer(half)) return;
    if (!editing) {
      const sure = await confirmDialog({
        title: `Seal it until ${dayWord(c.openDay)}?`, body: "You'll have a week to tweak it, then the wax sets.", confirmLabel: 'Seal my half', cancelLabel: 'Keep writing',
      });
      if (!sure) return;
    }
    setBusy(true);
    try {
      if (editing) await pair.editBeforeReveal(cleanHalf(half));
      else await pair.seal(cleanHalf(half));
      sfx.play('place');
      haptics.medium();
      if (!editing) quietly(announceHalf(c));
      setText(null);
      setEditing(false);
    } catch (err) {
      toast(sealErrorMessage(err), { tone: 'warn' });
    } finally {
      setBusy(false);
    }
  };

  if (!state.ready) return <Screen title={c.title}><Skeleton variant="card" height={300} /></Screen>;
  const peek = state.theirs?.exists && us.partner ? <OtterAvatar look={us.partner.otter} size={86} mood="happy" /> : undefined;

  if (writing && canSealHalf(openAt, now())) {
    return (
      <Screen title={c.title} subtitle={`Opens ${dayWord(c.openDay)}`} footer={(
        <div className="flex flex-col gap-1">
          {!recorded && <p role="status" className="pb-1 text-center text-sm text-ink-2">Sealing needs a connection the first time.</p>}
          <Button block size="lg" loading={busy} disabled={!recorded || !hasAnswer(half) || uploading} onClick={() => void seal()}>{editing ? 'Press the wax again' : 'Seal my half'}</Button>
          {editing && <Button block variant="ghost" onClick={() => { setText(null); setEditing(false); }}>Leave it as it was</Button>}
        </div>
      )}>
        <div className="flex flex-col gap-4">
          <p className="text-ink-2">Only you can read this until {dayWord(c.openDay)}. Answer as many as you like.{state.theirs?.exists ? ` ${us.Name}'s half is in.` : ''}</p>
          {PROMPT_SET_1.map((p) => (
            <Card key={p.key} data-prompt={p.key}>
              <TextArea label={p.prompt} hint={p.help} minRows={3} maxRows={24} maxLength={LIMITS.answer} value={half.answers[p.key] ?? ''} onChange={(v) => answer(p.key, v)} />
            </Card>
          ))}
          {half.photo ? (
            <PhotoSlot photo={half.photo} onCaption={(alt) => { if (half.photo) change({ ...half, photo: { ...half.photo, alt } }); }}
              onRemove={() => { if (half.photo && !editing) quietly(blobs.remove(half.photo.id)); const { photo: _gone, ...rest } = half; change(rest); }} />
          ) : <Button variant="secondary" icon={ImagePlus} loading={uploading} onClick={() => file.current?.click()}>Add a photo from this year</Button>}
          <input ref={file} type="file" accept="image/*" className="hidden" aria-label="Add a photo from this year" tabIndex={-1} onChange={(ev) => { pick(ev.target.files?.[0]); ev.target.value = ''; }} />
        </div>
      </Screen>
    );
  }

  const mine = state.mine;
  return (
    <Screen title={c.title} subtitle={`Opens ${dayWord(c.openDay)}`}>
      <div className="flex flex-col gap-5" data-still={still ? '' : undefined} data-half={stage}>
        <div className="flex flex-col items-center gap-2 pt-2 text-center">
          <TinArt size={180} days={Math.max(0, dayDiff(us.today, c.openDay))} peek={peek} />
          <h2 className="font-display text-2xl text-balance">
            {stage === 'soft' ? 'Sealed. The wax is still soft.' : mine ? `Sealed ${dayWord(mine.sealedAt)}. No peeking until ${dayWord(c.openDay)}.` : `It opens ${dayWord(c.openDay)}.`}
          </h2>
          {state.theirs?.exists && <p className="font-bold">{us.Name}'s half is in.</p>}
          <p className="text-ink-2">{pickLine(c.id, 'capsule', CAPSULE_LINES)}</p>
        </div>
        {stage === 'soft' && mine?.body && (
          <Card className="flex flex-col gap-4">
            {PROMPT_SET_1.filter((p) => hasInk(mine.body?.answers[p.key])).map((p) => (
              <div key={p.key}><h3 className="text-sm font-bold text-ink-2">{p.prompt}</h3><p className="mt-1 whitespace-pre-wrap break-words">{mine.body?.answers[p.key]}</p></div>
            ))}
            {mine.body.photo && <img src={blobs.url(mine.body.photo.id)} alt={mine.body.photo.alt || 'Your photo'} className="max-h-64 w-full rounded-control object-cover" />}
            <Button variant="secondary" onClick={() => { setText(mine.body ?? BLANK); setEditing(true); }}>Edit</Button>
          </Card>
        )}
      </div>
    </Screen>
  );
}
