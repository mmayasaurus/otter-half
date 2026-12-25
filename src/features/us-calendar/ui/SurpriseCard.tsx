// Surprise plans: what the planner sees, what the other one sees, and the unwrapping (spec 4.8, 8).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { ChevronDown, Gift, Plus } from 'lucide-react';
import { Badge, Button, Card, Checkbox, IconButton, TextField, confirmDialog, cx } from '@/core/ui';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { newId } from '@/core/sdk';
import { whoName } from '@/kits/us-common-kit';
import { STEPS_MAX, TITLE_MAX, type Occ } from '../model';
import { SURPRISE, fill } from '../content/copy';
import { useCalendar } from '../data/hooks';
import { revealSurprise, writePlan } from '../data/surprise';
import { dayText, whenText } from '../logic/time';
import { keepFree } from './OccRow';

export function Parcel({ size = 84, wobble = true }: { size?: number; wobble?: boolean }): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 84 84" aria-hidden="true" className={wobble ? 'us-cal-wobble' : undefined}>
      <rect x="13" y="32" width="58" height="42" rx="6" fill="var(--oh-together-soft)" stroke="var(--oh-ink)" strokeWidth="2.4" />
      <rect x="9" y="24" width="66" height="14" rx="5" fill="var(--oh-together-soft)" stroke="var(--oh-ink)" strokeWidth="2.4" />
      <path d="M37 24h10v50H37z" fill="var(--oh-accent)" stroke="var(--oh-ink)" strokeWidth="1.8" />
      <path d="M42 23C35 7 18 6 19 16c1 8 14 9 23 7Zm0 0C49 7 66 6 65 16c-1 8-14 9-23 7Z" fill="var(--oh-accent)" stroke="var(--oh-ink)" strokeWidth="2.2" strokeLinejoin="round" />
      <circle cx="42" cy="22.5" r="4" fill="var(--oh-accent)" stroke="var(--oh-ink)" strokeWidth="2" />
    </svg>
  );
}

/** Only ever what the other one may know. The planner sees it too, as a preview. */
export function PlaceholderFace({ occ, compact = false }: { occ: Pick<Occ, 'allDay' | 'start' | 'end' | 'day' | 'endDay' | 'surprise'>; compact?: boolean }): ReactElement {
  const { today, me, partner } = useCalendar();
  const s = occ.surprise!;
  return (
    <div className={cx('flex items-center gap-3', !compact && 'flex-col text-center')}>
      <Parcel size={compact ? 48 : 96} />
      <div className="min-w-0">
        <p className={cx('font-display', compact ? 'text-base' : 'text-2xl')}>{SURPRISE.title}</p>
        <p className="text-sm text-ink-2">{dayText(occ.day, today)} · {keepFree(occ)}</p>
        {s.dress && <p className="text-sm break-words text-ink-2">{fill(SURPRISE.dress, { dress: s.dress })}</p>}
        {s.hint && <p className="text-sm break-words text-ink-2">“{s.hint}”</p>}
        <p className="text-sm text-ink-2">{fill(SURPRISE.from, { name: s.by === me.id ? me.name : whoName(s.by, me, partner) })}</p>
      </div>
    </div>
  );
}

/** The planner's button, with one question first: there is no way back into the wrapping. */
export function useReveal(occ: Occ): () => void {
  const c = useCalendar();
  return () => {
    const plan = c.plans.get(occ.eventId);
    if (!plan) return;
    void confirmDialog({
      title: 'Reveal the surprise?', body: fill(SURPRISE.revealBody, { name: c.partner?.name ?? 'Your partner' }), confirmLabel: SURPRISE.reveal, cancelLabel: 'Not yet',
    }).then((yes) => {
      if (!yes) return;
      revealSurprise(occ, plan, c);
      celebrate('hearts');
      sfx.play('success');
      haptics.success();
    });
  };
}

export function PlannerCard({ occ }: { occ: Occ }): ReactElement | null {
  const c = useCalendar();
  const reveal = useReveal(occ);
  const [preview, setPreview] = useState(false);
  const [text, setText] = useState('');
  const plan = c.plans.get(occ.eventId);
  if (!plan) return null;
  const steps = plan.steps ?? [];
  const setSteps = (next: typeof steps): void => {
    writePlan(occ.eventId, { steps: next });
  };
  const add = (value: string): void => {
    const t = value.trim();
    if (!t || steps.length >= STEPS_MAX) return;
    setSteps([...steps, { id: newId(), text: t, done: false }]);
    setText('');
    sfx.play('pop');
  };
  return (
    <Card>
      <Badge>🤫 {SURPRISE.secret}</Badge>
      <p className="mt-2 text-sm text-ink-2">
        Really: {whenText({ allDay: plan.allDay, day: plan.day, endDay: plan.endDay ?? plan.day, start: plan.start ?? undefined, end: plan.end ?? undefined }, c.today)}
      </p>
      <p className="mt-3 text-sm font-bold">Getting it ready</p>
      {steps.map((s) => (
        <Checkbox key={s.id} label={s.text} value={s.done} strike onChange={(done) => {
          sfx.play('tap');
          setSteps(steps.map((x) => (x.id === s.id ? { ...x, done } : x)));
        }} />
      ))}
      {steps.length < STEPS_MAX && (
        <TextField
          label="Add a secret step" hideLabel placeholder="Add a secret step" value={text} onChange={setText} onSubmit={add} maxLength={TITLE_MAX}
          trailing={<IconButton label="Add step" size="sm" variant="plain" icon={<Plus />} disabled={!text.trim()} onClick={() => add(text)} />}
        />
      )}
      <button type="button" aria-expanded={preview} onClick={() => setPreview((v) => !v)} className="mt-2 flex min-h-11 w-full items-center justify-between text-left text-sm font-bold">
        What {c.partner?.name ?? 'your partner'} sees<ChevronDown aria-hidden="true" className={cx('size-4 transition-transform', preview && 'rotate-180')} />
      </button>
      {preview && <div className="mb-3 rounded-control bg-surface-2 p-3"><PlaceholderFace occ={occ} compact /></div>}
      <Button block icon={<Gift />} onClick={reveal}>{SURPRISE.reveal}</Button>
    </Card>
  );
}

/** The ribbon unties, the paper folds away, and the real title writes itself in. Then `onDone`. */
export function Unwrap({ title, emoji, onDone }: { title: string; emoji: string; onDone(): void }): ReactElement {
  const reduced = useReducedMotion();
  const [stage, setStage] = useState(reduced ? 2 : 0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const steps = reduced ? [] : [setTimeout(() => setStage(1), 900), setTimeout(() => setStage(2), 1500)];
    const cheer = setTimeout(() => {
      celebrate('hearts');
      sfx.play('success');
      haptics.success();
    }, reduced ? 50 : 1500);
    const end = setTimeout(() => done.current(), reduced ? 1200 : 3600);
    return () => [...steps, cheer, end].forEach(clearTimeout);
  }, [reduced]);
  return (
    <div className="flex min-h-64 flex-col items-center justify-center gap-4 py-8 text-center" role="status">
      <div className="relative h-28 w-28">
        <motion.div className="absolute inset-0 grid place-items-center" animate={stage === 0 ? { rotate: [0, -6, 6, -4, 4, 0], scale: 1, opacity: 1 } : { scale: 1.5, rotate: 14, opacity: 0 }} transition={{ duration: stage === 0 ? 0.8 : 0.55 }}>
          <Parcel size={112} wobble={false} />
        </motion.div>
        <motion.span aria-hidden="true" className="absolute inset-0 grid place-items-center text-6xl" initial={false} animate={stage === 2 ? { scale: 1, opacity: 1 } : { scale: 0.3, opacity: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 15 }}>
          {emoji || '🎁'}
        </motion.span>
      </div>
      {stage === 2 && (
        <p className="font-display text-3xl break-words" aria-label={title}>
          {Array.from(title).map((ch, i) => (
            <motion.span key={i} aria-hidden="true" initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.035, duration: 0.05 }}>{ch}</motion.span>
          ))}
        </p>
      )}
    </div>
  );
}
