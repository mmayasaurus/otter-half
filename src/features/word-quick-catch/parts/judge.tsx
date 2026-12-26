// What the reveal and the round sheet share: the "same or not" line, and the raised eyebrow.
import { motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Badge, Button, OtterAvatar } from '@/core/ui';
import type { OtterAvatarProps } from '@/core/ui';
import { t } from '../data/strings';
import { markControl } from '../logic/phase';
import type { CatView } from '../logic/score';
import { setMark, undoMark } from '../store';
import type { CastView, RoundView } from '../store';

export function starLabel(on: boolean, whose: string, answer: string): string {
  return on ? `Take ${whose} ${answer} off the keepers` : `Keep ${whose} ${answer}`;
}

/** Whether a pair counts as the same, and the one tap that may still change it. `settled`: the round is final. */
export function RelationLine({ cast, view, cat, settled }: { cast: CastView; view: RoundView; cat: CatView; settled: boolean }) {
  if (!cat.relation) return null;
  const { me, partner } = cast;
  const p = partner.name;
  const live = cat.mark && !cat.mark.undoneBy ? cat.mark : null;
  const control = settled ? null : markControl(cat, me.id);
  const words = cat.relation === 'exact'
    ? t('reveal.same')
    : live
      ? live.by === me.id
        ? t(live.state === 'same' ? 'reveal.youCounted' : 'reveal.youSplit')
        : t(live.state === 'same' ? 'reveal.theyCounted' : 'reveal.theySplit', { p })
      : t(cat.relation === 'stem' ? 'reveal.stem' : 'reveal.different');
  const act = () => {
    sfx.play(control === 'mark-same' ? 'match' : 'pop', { volume: 0.7 });
    haptics.light();
    if (control === 'undo') undoMark(cast, view.n, cat.cat);
    else setMark(cast, view.n, cat.cat, control === 'mark-same' ? 'same' : 'split');
  };
  const label = control === 'mark-same' ? 'reveal.countSame' : control === 'mark-split' ? 'reveal.notSame' : live?.state === 'same' ? 'reveal.undoSame' : 'reveal.undoSplit';
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
      <Badge tone={cat.same ? 'good' : undefined} icon={cat.same ? '🟰' : undefined}>{words}</Badge>
      {control && <Button size="sm" variant="ghost" className="min-h-11" onClick={act}>{t(label)}</Button>}
    </div>
  );
}

/** My otter, with an eyebrow that goes up when I say Really? */
export function BrowOtter({ raised, size = 64, ...rest }: { raised: boolean } & OtterAvatarProps) {
  const still = useReducedMotion();
  return (
    <span className="relative inline-block" style={{ width: size, height: size }}>
      <OtterAvatar size={size} {...rest} />
      {raised && (
        <svg viewBox="0 0 64 64" className="pointer-events-none absolute inset-0" aria-hidden="true">
          <motion.path
            d="M37.5 22.5q5-4.5 9.5-1" fill="none" stroke="var(--oh-ink)" strokeWidth="2.6" strokeLinecap="round"
            initial={still ? { opacity: 0 } : { y: 5, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.25, ease: 'easeOut' }}
          />
        </svg>
      )}
    </span>
  );
}
