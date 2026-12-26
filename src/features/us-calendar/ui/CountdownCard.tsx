// Days until the things you are looking forward to: the Home strip, the hero and the shelf rows (spec 3.6).
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { ChevronRight, Hourglass } from 'lucide-react';
import { motion } from 'motion/react';
import { Button, Card, OtterAvatar, cx } from '@/core/ui';
import { sfx, useReducedMotion } from '@/core/fx';
import { getPref, setPref } from '@/core/prefs';
import { useNav } from '@/core/nav';
import { FEATURE, routes } from '../model';
import { COPY } from '../content/copy';
import { countWords, dateEmoji, stripCards, turningText, type DateCard } from '../logic/shelf';
import { dayText } from '../logic/time';
import { useCalendar } from '../data/hooks';

const SEEN = `${FEATURE}.flipped`;

/** True once per date and day on this phone: the number then flips over from yesterday's. */
function useFirstSight(card: DateCard): boolean {
  const { me } = useCalendar();
  const key = `${me.id}.${card.date.id}`;
  const [first] = useState(() => card.inDays > 1 && getPref<Record<string, number>>(SEEN, {})[key] !== card.inDays);
  useEffect(() => {
    const seen = getPref<Record<string, number>>(SEEN, {});
    if (seen[key] === card.inDays) return;
    const kept = Object.entries(seen).slice(-60);
    setPref(SEEN, { ...Object.fromEntries(kept), [key]: card.inDays });
  }, [key, card.inDays]);
  return first;
}

let lastFlip = 0;
/** Several cards may turn at once; one sound is plenty. */
function flipSound(): void {
  if (Date.now() - lastFlip < 1500) return;
  lastFlip = Date.now();
  sfx.play('flip', { volume: 0.5 });
}

export function Count({ card, size }: { card: DateCard; size: 'strip' | 'hero' }): ReactElement {
  const first = useFirstSight(card);
  const reduced = useReducedMotion();
  const words = countWords(card.inDays);
  const isNumber = words.small !== '';
  const flip = first && isNumber && !reduced;
  const played = useRef(false);
  useEffect(() => {
    if (!flip || played.current) return;
    played.current = true;
    flipSound();
  }, [flip]);
  const text = cx('font-display nums leading-none', size === 'hero' ? (isNumber ? 'text-6xl' : 'text-4xl') : isNumber ? 'text-3xl' : 'text-xl');
  return (
    <span className={cx('flex flex-col', size === 'hero' && 'items-center')} style={{ perspective: 300 }}>
      <motion.span
        key={words.big} className={text}
        initial={flip ? { rotateX: -92, opacity: 0.2 } : false} animate={{ rotateX: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 17 }}
      >
        {words.big}
      </motion.span>
      {words.small && <span className={cx('font-bold text-ink-2', size === 'hero' ? 'mt-1 text-base' : 'text-xs')}>{words.small}</span>}
    </span>
  );
}

/** Both otters with a tiny banner between them. */
export function BannerOtters({ size = 34, text = 'Today!' }: { size?: number; text?: string }): ReactElement {
  const { me, partner } = useCalendar();
  return (
    <span className="us-cal-wiggle flex items-end" aria-hidden="true">
      <OtterAvatar look={me.otter} size={size} mood="excited" />
      <svg width={size * 1.7} height={size} viewBox="0 0 60 36" className="-mx-1.5">
        <path d="M3 9q27 7 54 0v15q-27 7-54 0z" fill="var(--oh-accent)" stroke="var(--oh-ink)" strokeWidth="1.6" strokeLinejoin="round" />
        <text x="30" y="23" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="var(--oh-accent-ink)">{text}</text>
      </svg>
      {partner && <OtterAvatar look={partner.otter} size={size} mood="excited" />}
    </span>
  );
}

export function PrepPill({ card }: { card: DateCard }): ReactElement | null {
  const { prepOf } = useCalendar();
  const { done, total } = prepOf(card.date.id, card.day);
  if (total === 0) return null;
  return (
    <span className="nums shrink-0 rounded-pill bg-good-soft px-2 py-0.5 text-xs font-bold text-ink">
      {done}/{total}<span className="sr-only"> ready</span>
    </span>
  );
}

export function CountdownStrip(): ReactElement {
  const { coming, profile, today, loading } = useCalendar();
  const nav = useNav();
  const cards = stripCards(coming, profile.apartMode);
  // A nearer day that arrives while the strip is open would sit out of sight: the browser keeps the old first card in place.
  const strip = useRef<HTMLUListElement>(null);
  const first = cards[0]?.date.id;
  useLayoutEffect(() => {
    if (strip.current) strip.current.scrollLeft = 0;
  }, [first, loading]);
  if (loading) return <div className="h-12" />;
  if (cards.length === 0) {
    return (
      <Button variant="secondary" size="sm" block icon={<Hourglass />} onClick={() => nav.go(routes.newDate)}>{COPY.countdownInvite}</Button>
    );
  }
  return (
    <ul ref={strip} aria-label="Countdowns" className="scrollbar-none -mx-4 flex snap-x scroll-px-4 gap-2.5 overflow-x-auto px-4 pt-0.5 pb-1.5">
      {cards.map((c) => (
        <li key={c.date.id} className="snap-start">
          <button
            type="button" onClick={() => nav.go(routes.date(c.date.id))} data-countdown={c.date.id}
            className={cx(
              'flex h-full w-36 flex-col rounded-card border p-2.5 text-left shadow-card transition-transform duration-150 active:scale-[0.97]',
              c.inDays === 0 ? 'us-cal-wiggle border-accent bg-accent-soft' : 'border-line bg-surface',
            )}
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <span aria-hidden="true" className="shrink-0 text-lg leading-none">{dateEmoji(c.date)}</span>
              <span className="min-w-0 flex-1 truncate text-sm font-bold">{c.date.title}</span>
            </span>
            <span className="mt-1.5 flex items-end justify-between gap-1"><Count card={c} size="strip" /><PrepPill card={c} /></span>
            <span className="mt-1 truncate text-xs text-ink-2">{[dayText(c.day, today), turningText(c)].filter(Boolean).join(' · ')}</span>
          </button>
        </li>
      ))}
      <li className="snap-start">
        <button type="button" onClick={() => nav.go(routes.shelf)} className="grid h-full min-h-24 w-20 place-content-center justify-items-center gap-1 rounded-card border border-dashed border-line-strong text-sm font-bold text-ink-2 active:scale-[0.97]">
          <ChevronRight aria-hidden="true" className="size-5" />See all
        </button>
      </li>
    </ul>
  );
}

export function HeroCard({ card }: { card: DateCard }): ReactElement {
  const { today } = useCalendar();
  const nav = useNav();
  return (
    <Card onClick={() => nav.go(routes.date(card.date.id))} className={cx('text-center', card.inDays === 0 && 'us-cal-wiggle')}>
      <span className="flex flex-col items-center gap-2 py-3">
        {card.inDays === 0 ? <BannerOtters size={52} /> : <span aria-hidden="true" className="text-4xl leading-none">{dateEmoji(card.date)}</span>}
        <span className="max-w-full font-display text-xl break-words">{card.date.title}</span>
        <Count card={card} size="hero" />
        <span className="flex items-center gap-2 text-sm text-ink-2">{[dayText(card.day, today), turningText(card)].filter(Boolean).join(' · ')}<PrepPill card={card} /></span>
      </span>
    </Card>
  );
}
