// The card before a splash: icon, title landing with a squash, what to do in a handful of words, and the gesture.
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { sfx } from '@/core/fx';
import { cx } from '@/core/ui';
import type { ComfortLevel } from '@/kits/arcade-kit';
import { COPY } from '../content/copy';
import type { SplashId, SplashRules } from '../logic/types';
import { COMFORT_SIGN, COMFORT_WORD } from './sides';

export function ComfortChip({ level, name, className }: { level: ComfortLevel; name?: string; className?: string }) {
  return (
    <span className={cx('inline-flex max-w-full items-center gap-1.5 rounded-pill bg-surface-2 px-3 py-1 text-sm font-bold text-ink-2', className)} data-testid="sd-comfort">
      {name && <span className="truncate">{name}</span>}
      <span aria-hidden="true">{COMFORT_SIGN[level]}</span>{COMFORT_WORD[level]}
    </span>
  );
}

const loop = { duration: 1, repeat: Infinity } as const;

/** A one-second miniature of the gesture. */
function Gesture({ id, calm }: { id: SplashId; calm: boolean }) {
  const finger = (x: number[], y: number[]) => (
    <motion.span
      className="absolute left-0 top-0 size-7 rounded-pill border-4 border-surface bg-play shadow-pop" aria-hidden="true"
      initial={false} animate={calm ? { x: x[0]!, y: y[0]! } : { x, y, scale: [1, 0.75, 1, ...x.slice(2).map((_, i) => (i % 2 ? 1 : 0.75))].slice(0, x.length) }} transition={calm ? { duration: 0 } : loop}
    />
  );
  const box = 'absolute flex items-center justify-center rounded-control border-2 border-line-strong bg-surface font-display text-lg text-ink-2';
  if (id === 'quick-paws' || id === 'heave-ho') {
    return (
      <div className="relative h-20 w-40" aria-hidden="true">
        <motion.span className="absolute left-14 top-4 size-12 rounded-pill border-4 border-cove" initial={false} animate={calm ? {} : { scale: [0.7, 1.35, 0.7], opacity: [1, 0.3, 1] }} transition={loop} />
        {finger([66, 66, 66], [38, 26, 38])}
      </div>
    );
  }
  if (id === 'tide-order') {
    return (
      <div className="relative h-20 w-40" aria-hidden="true">
        {[[10, 34], [58, 6], [108, 34]].map(([x, y], i) => <span key={x} className={cx(box, 'size-10 rounded-pill')} style={{ left: x, top: y }}>{i + 1}</span>)}
        {finger([24, 72, 122], [50, 24, 50])}
      </div>
    );
  }
  return (
    <div className="relative h-20 w-40" aria-hidden="true">
      {[0, 1, 2].map((i) => <span key={i} className={cx(box, 'h-10 w-11')} style={{ left: 4 + i * 54, top: 22 }}>{id === 'thumb-type' ? 'SEA'[i] : [6, 7, 8][i]}</span>)}
      {id === 'thumb-type' ? finger([18, 72, 126], [44, 44, 44]) : finger([72, 72, 72], [56, 44, 56])}
    </div>
  );
}

export interface SplashIntroProps {
  splash: Pick<SplashRules, 'id' | 'title' | 'verb' | 'icon' | 'howTo'>;
  comfort: ComfortLevel;
  /** Pips, "Splash 2 of 5", both comfort chips. Replaces the single chip. */
  extra?: ReactNode;
  calm: boolean;
  /** "Tap to start" is on. */
  canSkip: boolean;
  /** Live play: the kit counts 3-2-1 over the middle, so the words go above it and the rest below. */
  around?: boolean;
}

export function SplashIntro({ splash, comfort, extra, calm, canSkip, around = false }: SplashIntroProps) {
  useEffect(() => {
    sfx.play('splash', { volume: 0.6 });
  }, [splash.id]);
  if (around) {
    return (
      <div className="mx-auto flex h-full max-w-lg flex-col justify-between p-4" data-testid="sd-intro" data-splash={splash.id}>
        <motion.div
          className="relative z-[31] flex items-center gap-3 rounded-card bg-surface p-4 shadow-pop"
          initial={calm ? { opacity: 0 } : { y: -40, scaleY: 0.7, opacity: 0 }} animate={{ y: 0, scaleY: 1, opacity: 1 }} transition={calm ? { duration: 0.15 } : { type: 'spring', stiffness: 420, damping: 20 }}
        >
          <span className="flex size-16 flex-none items-center justify-center rounded-pill bg-cove-soft text-4xl" aria-hidden="true">{splash.icon}</span>
          <span className="min-w-0">
            <span className="block font-display text-3xl leading-tight text-tone">{splash.title}</span>
            <span className="block font-display text-xl leading-tight">{splash.verb}</span>
            <span className="mt-1 block text-sm text-ink-2">{splash.howTo[1]}</span>
          </span>
        </motion.div>
        <div className="relative z-[31] flex flex-col items-center gap-3 rounded-card bg-surface p-4 shadow-pop">{extra}</div>
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-5 text-center" data-testid="sd-intro" data-splash={splash.id}>
      <span className="flex size-20 flex-none items-center justify-center rounded-pill bg-cove-soft text-5xl" aria-hidden="true">{splash.icon}</span>
      <motion.h2
        className="font-display text-4xl text-tone" initial={calm ? { opacity: 0 } : { scaleX: 1.35, scaleY: 0.6, y: -24, opacity: 0 }} animate={{ scaleX: 1, scaleY: 1, y: 0, opacity: 1 }}
        transition={calm ? { duration: 0.15 } : { type: 'spring', stiffness: 480, damping: 16 }}
      >
        {splash.title}
      </motion.h2>
      <p className="font-display text-2xl" aria-label={splash.verb}>
        {splash.verb.split(' ').map((word, i) => (
          <motion.span key={i} aria-hidden="true" className="inline-block whitespace-pre" initial={{ opacity: calm ? 1 : 0 }} animate={{ opacity: 1 }} transition={{ delay: calm ? 0 : 0.18 + i * 0.07, duration: 0.05 }}>{word} </motion.span>
        ))}
      </p>
      <Gesture id={splash.id} calm={calm} />
      <p className="max-w-xs text-balance text-ink-2">{splash.howTo[1]}</p>
      {extra ?? <ComfortChip level={comfort} />}
      <p className={cx('h-6 font-bold text-tone transition-opacity', canSkip ? 'opacity-100' : 'opacity-0')} aria-hidden={!canSkip}>{COPY.skip}</p>
    </div>
  );
}
