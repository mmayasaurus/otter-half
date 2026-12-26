// Good things as cards, one set or two (spec 3.7). The two about each other always come last.
import type { ReactNode } from 'react';
import { Card, cx } from '@/core/ui';
import { OtterAvatar } from '@/kits/pet-otter-kit';
import type { Who } from '../store';
import type { MemberId, Tide, TideSet } from '../types';
import './reeds.css';

export interface Side { by: MemberId; name: string; set: TideSet; /** who the third card is about */ about: string }
export function sideOf(who: Who, by: MemberId, set: TideSet): Side {
  const mine = by === who.me.id;
  return { by, set, name: mine ? 'You' : who.partner?.name ?? 'Your partner', about: mine ? who.partner?.name ?? 'someone good to you' : 'you' };
}

export function ThingCard({ side, index, className }: { side: Side; index: 0 | 1 | 2; className?: string }): ReactNode {
  const tide: Tide = side.set.things[index];
  if (!tide.text) return null;
  const about = index === 2;
  return (
    <Card tone={about ? 'accent' : undefined} className={cx('h-full', className)}>
      <div className="flex items-center gap-2 text-sm font-bold text-ink-2">
        <OtterAvatar memberId={side.by} size={24} />
        <span>{side.name}{about && `, about ${side.about}`}</span>
        {about && <span aria-hidden="true" className="ml-auto">🐾</span>}
      </div>
      <p className={cx('mt-2 whitespace-pre-wrap wrap-anywhere font-semibold text-ink', about ? 'font-display text-xl leading-snug' : 'text-lg')}>{tide.text}</p>
      {tide.why && <p className="mt-1 whitespace-pre-wrap wrap-anywhere text-ink-2">{/^because\b/i.test(tide.why) ? tide.why : `Because ${tide.why}`}</p>}
    </Card>
  );
}
/** The cards that hold something, in reading order: 1, 1, 2, 2, then the pair about each other. */
export const steps = (sides: readonly Side[]): { side: Side; index: 0 | 1 }[] =>
  ([0, 1] as const).flatMap((index) => sides.filter((s) => s.set.things[index].text).map((side) => ({ side, index })));

export function AboutPair({ sides, className }: { sides: readonly Side[]; className?: string }): ReactNode {
  return (
    <div className={cx('grid grid-cols-[repeat(auto-fit,minmax(min(100%,10.4rem),1fr))] gap-3', className)}>
      {sides.filter((s) => s.set.things[2].text).map((s) => <ThingCard key={s.by} side={s} index={2} />)}
    </div>
  );
}
export function SetCards({ sides, unfurl }: { sides: readonly Side[]; unfurl?: boolean }): ReactNode {
  return (
    <div className="grid gap-3">
      {steps(sides).map(({ side, index }, i) => <div key={`${side.by}${index}`} className={unfurl ? 'rn-unfurl' : undefined} style={unfurl ? { animationDelay: `${i * 0.12}s` } : undefined}><ThingCard side={side} index={index} /></div>)}
      <AboutPair sides={sides} />
    </div>
  );
}
