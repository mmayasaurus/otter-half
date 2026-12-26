// A paper cup, one line, and Oona Tack at full volume (spec 3.9, 4.11).
import { useEffect, useState } from 'react';
import type { JSX } from 'react';
import { haptics, sfx } from '@/core/fx';
import { Button, TextField } from '@/core/ui';
import { NpcPortrait } from '@/kits/rpg-art-world';
import { hash32 } from '@/kits/rpg-engine';
import { HeroFace, Note, pickLine, t, useCalm, useStages } from './parts';
import { keepToast, readToast, useSeen } from './local';
import { COUNT_FROM, TOAST_MAX, canEditToast, cleanToast, toastStage } from './rules/festival';
import { postToasts } from './rewards';
import { FRAY_TOASTS, OONA_BEFORE, OONA_CUP, OONA_REACTIONS, STRINGS, TOAST_STARTERS } from './strings';
import { FRAY } from './types';
import type { FestivalDoc } from './types';
import { book, useAct } from './useScene';
import type { Scene } from './useScene';

const READ_MS = [1300, 1500, 1500, 1500] as const;

const Cup = ({ size = 40 }: { size?: number }): JSX.Element => (
  <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="shrink-0">
    <path d="M9 10h22l-3 23q-.3 2-2.200 2H14.200Q12.300 35 12 33z" fill="var(--oh-surface)" stroke="var(--oh-ink)" strokeWidth="2" strokeLinejoin="round" />
    <path d="M10.500 20h19l-1 8h-17z" fill="var(--oh-accent)" opacity=".55" /><ellipse cx="20" cy="10" rx="11" ry="3" fill="var(--oh-shell-soft)" stroke="var(--oh-ink)" strokeWidth="2" />
  </svg>
);
/** Oona only has one volume. */
const Oona = ({ text }: { text: string }): JSX.Element => <p className="story-rise font-display text-sm leading-snug font-semibold tracking-wide uppercase">{text}</p>;

function Reading({ scene, f, onHeard }: { scene: Scene; f: FestivalDoc | undefined; onHeard(): void }): JSX.Element {
  const { calm } = useCalm();
  const { stage, skip } = useStages(READ_MS, true, calm);
  const over = stage >= READ_MS.length;
  useEffect(() => { if (over) onHeard(); }, [over, onHeard]);
  useEffect(() => { if (stage === 1 || stage === 3) { sfx.play('place'); haptics.light(); } }, [stage]);
  const { chapterId } = scene.ref;
  return (
    <div className="flex flex-col gap-3" onClick={over ? undefined : skip} aria-live="polite" data-testid="reading" data-over={over || undefined}>
      <div className="flex items-center gap-3"><NpcPortrait npcId="oona-tack" size={56} expression={over ? 'moved' : 'plain'} decorative /><Oona text={OONA_BEFORE} /></div>
      {scene.cast.map((hero, i) => {
        if (stage < 1 + i * 2) return null;
        const text = hero.id === FRAY ? pickLine(FRAY_TOASTS, chapterId) : f?.toasts?.[hero.id]?.text ?? '';
        const reaction = text ? OONA_REACTIONS[(hash32(chapterId) + i * 5) % OONA_REACTIONS.length]! : OONA_CUP[(hash32(chapterId) + i) % OONA_CUP.length]!;
        return (
          <div key={hero.id} className="story-rise flex flex-col gap-2 rounded-card bg-surface-2 p-3">
            <p className="flex items-center gap-2 text-sm font-bold text-ink-2"><HeroFace scene={scene} hero={hero} size={28} />{t(STRINGS.toastFrom, { hero: hero.name })}</p>
            {text ? <p dir="auto" className="font-display text-xl leading-snug font-semibold wrap-anywhere" data-testid="toast-text">{text}</p> : <p className="flex items-center gap-2 font-semibold"><Cup size={32} />{STRINGS.cupOnly}</p>}
            {stage >= 2 + i * 2 && <Oona text={reaction} />}
          </div>
        );
      })}
    </div>
  );
}

export function ToastCard({ scene, f }: { scene: Scene; f: FestivalDoc | undefined }): JSX.Element | null {
  const act = useAct();
  const { me, cast, ref } = scene;
  const [text, setText] = useState(() => readToast(ref.chapterId));
  const [editing, setEditing] = useState(false);
  const [heard, markHeard] = useSeen('toasts', ref.chapterId);
  const [open, setOpen] = useState(false);
  if (scene.seat === null) return null;
  const other = cast[scene.seat === 'a' ? 1 : 0];
  const stage = toastStage(f, cast, me);
  const mine = f?.toasts?.[me];
  const theirsIn = scene.partner !== null && f?.toasts?.[scene.partner] !== undefined;

  const send = (raw: string): void => act.go('toast', async () => {
    haptics.success();
    sfx.play('pop');
    const work = book.toast(ref, me, raw);
    setEditing(false);
    keepToast(ref.chapterId, '');
    if (scene.online) await work; // offline it travels later
  });
  const starters = Array.from({ length: 5 }, (_, i) => TOAST_STARTERS[(hash32(ref.chapterId + me) + i) % TOAST_STARTERS.length]!);

  return (
    <section className="flex flex-col gap-3 rounded-card bg-surface p-4 shadow-card" data-testid="toast-card" data-stage={stage}>
      <h2 className="flex items-center gap-3 font-display text-xl leading-tight font-semibold"><Cup />{stage === 'both' ? STRINGS.toastBoth : t(STRINGS.toastTo, { hero: other.name })}</h2>
      {(stage === 'mine-open' || (editing && canEditToast(f, cast, me))) && (
        <>
          {theirsIn && <p className="text-sm leading-snug font-semibold text-ink-2" data-testid="theirs-in">{t(STRINGS.toastTheirs, { partner: scene.partnerName })}</p>}
          <TextField
            label={STRINGS.toastLabel} hint={STRINGS.toastHint} value={text} maxLength={TOAST_MAX} showCount={Array.from(text).length >= COUNT_FROM}
            onChange={(v) => { setText(v); keepToast(ref.chapterId, v); }} onSubmit={() => { if (cleanToast(text)) send(text); }}
          />
          <div className="flex flex-wrap gap-2">
            {starters.map((s) => {
              const line = t(s, { hero: other.name });
              return <button key={s} type="button" className="min-h-11 rounded-pill bg-surface-2 px-3.5 text-left text-sm leading-tight font-semibold active:scale-[0.97]" onClick={() => { setText(line); keepToast(ref.chapterId, line); }}>{line}</button>;
            })}
          </div>
          <Button block disabled={!cleanToast(text)} loading={act.busy === 'toast'} onClick={() => send(text)}>{STRINGS.toastSend}</Button>
          <Button block variant="ghost" disabled={act.busy !== null} onClick={() => { setText(''); send(''); }}>{STRINGS.justCup}</Button>
        </>
      )}
      {stage === 'mine-in' && !editing && mine && (
        <>
          {mine.text ? <p dir="auto" className="rounded-card bg-surface-2 px-3 py-2 font-display text-lg leading-snug font-semibold wrap-anywhere">{mine.text}</p> : <p className="font-semibold">{STRINGS.cupOnly}</p>}
          <p className="leading-snug text-ink-2" role="status">{STRINGS.toastIn}</p>
          <Button variant="ghost" onClick={() => { setText(mine.text); setEditing(true); }}>{STRINGS.toastEdit}</Button>
        </>
      )}
      {stage === 'both' && (open || heard
        ? (open ? <Reading scene={scene} f={f} onHeard={() => { if (!heard) { markHeard(); void postToasts(scene); } }} /> : (
          <Button block variant="secondary" onClick={() => setOpen(true)}>{STRINGS.hearAgain}</Button>
        ))
        : <Button block size="lg" onClick={() => setOpen(true)}>{STRINGS.toastRead}</Button>)}
      <Note text={act.note} />
    </section>
  );
}
