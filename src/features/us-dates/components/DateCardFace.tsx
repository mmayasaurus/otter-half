// The face of a date card: a tinted sky with the emoji on a wave, then the idea, its twist and its tags (spec 3.2).
import { useId, useState, type ReactElement, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { BatteryLow, Bike, Clock, Coins, House, Radio, Rocket, Sparkles, Sun, Users } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { CATEGORY, COST, ENERGY, LENGTH, PLACE } from '../copy';
import type { Idea } from '../types';
import { TINT } from './art';

const ENERGY_ICON = { low: BatteryLow, medium: Bike, high: Rocket } as const;

/** Every tag is an icon and a word. */
export function TagRow({ card, className }: { card: Idea; className?: string }): ReactElement {
  const Energy = ENERGY_ICON[card.energy];
  const tags: [string, ReactNode][] = [
    [PLACE[card.place], card.place === 'home' ? <House size={14} /> : <Sun size={14} />],
    [COST[card.cost], <Coins size={14} />],
    [LENGTH[card.len], <Clock size={14} />],
    [ENERGY[card.energy], <Energy size={14} />],
    ...(card.apart ? [['Works from afar', <Radio size={14} />] as [string, ReactNode]] : []),
    ...(card.access ? [['Open to all', <Users size={14} />] as [string, ReactNode]] : []),
  ];
  return (
    <ul className={cx('flex flex-wrap gap-x-2.5 gap-y-1 text-xs font-semibold text-ink-2', className)} aria-label="Tags">
      {tags.map(([label, icon]) => (
        <li key={label} className="inline-flex items-center gap-1 whitespace-nowrap"><span aria-hidden="true" className="text-ink-3">{icon}</span>{label}</li>
      ))}
    </ul>
  );
}

export function EmojiTile({ card, size = 'md' }: { card: Pick<Idea, 'cat' | 'emoji'>; size?: 'md' | 'lg' }): ReactElement {
  return (
    <span aria-hidden="true" className={cx('grid shrink-0 place-items-center rounded-control', TINT[card.cat], card.cat === 'ours' && 'border border-dashed border-line-strong', size === 'lg' ? 'size-14 text-3xl' : 'size-11 text-2xl')}>
      {card.emoji}
    </span>
  );
}

/** Fills the box it is given, and grows with large text. */
export function DateCardFace({ card, ribbon, heading: Heading = 'h2', className }: { card: Idea; ribbon?: string; heading?: 'h2' | 'h3'; className?: string }): ReactElement {
  const [twisted, setTwisted] = useState(false);
  const still = useReducedMotion();
  const clip = useId();
  const ours = card.cat === 'ours';
  const flip = (): void => {
    sfx.play('flip');
    haptics.tap();
    setTwisted((t) => !t);
  };
  return (
    <div className={cx('flex h-full min-h-full flex-col bg-surface text-ink', className)} data-card={card.id}>
      <div data-part="sky" className={cx('relative flex min-h-[34%] flex-none flex-col items-center justify-center px-4 pt-9 pb-6', TINT[card.cat])}>
        <p className="absolute inset-x-4 top-2.5 flex items-center justify-between gap-2 text-sm font-bold text-ink">
          <span>{CATEGORY[card.cat].label}</span>
          <span aria-hidden="true">{CATEGORY[card.cat].glyph}</span>
        </p>
        <span aria-hidden="true" data-part="emoji" className="text-[56px] leading-none drop-shadow-sm">{card.emoji}</span>
        <svg viewBox="0 0 340 18" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-x-0 -bottom-px h-[16px] w-full text-surface">
          <clipPath id={clip}><rect width="340" height="18" /></clipPath>
          <path clipPath={`url(#${clip})`} d="M0 9c28-12 57-12 85 0s57 12 85 0 57-12 85 0 57 12 85 0v10H0Z" fill="currentColor" />
          {ours && <path d="M0 9c28-12 57-12 85 0s57 12 85 0 57-12 85 0 57 12 85 0" fill="none" stroke="var(--oh-line-strong)" strokeWidth="1.5" strokeDasharray="5 5" vectorEffect="non-scaling-stroke" />}
        </svg>
        {ribbon && (
          <span className="absolute -left-1 bottom-4 max-w-[80%] rounded-r-pill bg-together px-3 py-1 text-xs font-bold text-together-ink shadow-card">{ribbon}</span>
        )}
      </div>
      <div data-part="body" className="flex flex-1 flex-col gap-2.5 px-4 pt-1.5 pb-4">
        <Heading className="font-display text-2xl leading-tight font-semibold text-balance">{card.title}</Heading>
        <div className="flex-1 [perspective:700px]">
          <motion.div key={twisted ? 'twist' : 'how'} className="flex flex-col gap-1.5" style={{ transformOrigin: '50% 40%' }}
            initial={still ? { opacity: 0 } : { rotateX: -80, opacity: 0.2 }} animate={{ rotateX: 0, opacity: 1 }} transition={{ duration: still ? 0.2 : 0.26 }}>
            {twisted ? (
              <p className="rounded-control bg-surface-2 p-3 font-display text-lg leading-snug" aria-live="polite">{card.twist}</p>
            ) : card.how.filter(Boolean).map((line) => <p key={line} className="text-[0.95rem] leading-snug text-ink-2">{line}</p>)}
          </motion.div>
        </div>
        {card.twist && (
          <button type="button" onClick={flip} aria-pressed={twisted}
            className="relative inline-flex min-h-9 items-center gap-1.5 self-start rounded-pill border border-line-strong bg-surface px-3 text-sm font-bold text-ink transition-transform duration-150 before:absolute before:-inset-1 active:scale-95">
            <Sparkles size={15} aria-hidden="true" className="text-tone" />{twisted ? 'How it goes' : 'Twist'}
          </button>
        )}
        <TagRow card={card} />
      </div>
    </div>
  );
}
