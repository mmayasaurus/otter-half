// Small pieces shared by the screens.
import { ArrowDown, ArrowUp, Equal, Sprout } from 'lucide-react';
import { memo } from 'react';
import type { ReactNode } from 'react';
import { cx } from '@/core/ui';
import { HeroPortrait, MaterialIcon } from '@/kits/rpg-art';
import type { ContentIndex } from '@/kits/rpg-engine';
import { RARITY_LABEL, SLOT_LABEL, STAT_LABEL } from '@/kits/rpg-ui';
import { COPY, say } from '../copy';
import { useGear } from '../gear-context';
import { orderedCounts } from '../logic/adapt';
import type { Counts, ItemView } from '../logic/adapt';
import type { DiffLine } from '../logic/compare';

/** "Second-Best Oar plus 2, Fine Tool, power plus 5" */
export function spokenName(v: ItemView): string {
  const name = v.item.plus > 0 ? say(COPY.namePlus, { name: v.name, n: v.item.plus }) : v.name;
  const stat = STAT_LABEL[v.item.stat.id].toLowerCase();
  return v.slot
    ? say(COPY.cellName, { name, rarity: RARITY_LABEL[v.item.rarity], slot: SLOT_LABEL[v.slot], stat, n: v.stat })
    : say(COPY.cellNameBare, { name, stat, n: v.stat });
}

export function DiffLines({ lines }: { lines: DiffLine[] }) {
  return (
    <ul className="flex flex-col gap-1.5" data-testid="diff">
      {lines.map((l) => {
        if (l.k !== 'stat') {
          return (
            <li key={l.k} className="flex items-start gap-2 text-sm leading-snug font-semibold text-ink-2">
              {l.k === 'small' ? <Sprout size={18} aria-hidden="true" className="flex-none text-good" /> : <Equal size={18} aria-hidden="true" className="flex-none" />}
              {l.k === 'small' ? COPY.small : COPY.even}
            </li>
          );
        }
        const up = l.by > 0;
        const Arrow = up ? ArrowUp : ArrowDown;
        const stat = STAT_LABEL[l.stat];
        return (
          <li key={l.stat} className="nums flex flex-wrap items-center gap-x-2 font-bold" data-stat={l.stat}>
            <span className="oh-sr">{say(up ? COPY.diffUp : COPY.diffDown, { stat, before: l.before, after: l.after, n: Math.abs(l.by) })}</span>
            <Arrow size={18} aria-hidden="true" className={cx('flex-none', up ? 'text-good' : 'text-ink-3')} />
            <span aria-hidden="true">{stat} {l.before} → {l.after}</span>
            <span aria-hidden="true" className={cx('text-sm', up ? 'text-good' : 'text-ink-2')}>{up ? '+' : '−'}{Math.abs(l.by)}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** What something costs, against my stores: "have / need", and what is still to find. */
export function CostChips({ cost, stock, c, shaking }: { cost: Counts; stock: Counts; c: ContentIndex; shaking?: boolean }) {
  return (
    <span className={cx('flex flex-wrap gap-1.5', shaking && 'gear-a-shake')} data-testid="cost">
      {orderedCounts(cost, c).map(({ view, n }) => {
        const have = stock[view.id] ?? 0;
        const short = n - have;
        return (
          <span key={view.id} data-short={short > 0 || undefined} className={cx('gear-chip', short > 0 && 'gear-chip--short')}>
            <span className="oh-sr">{say(COPY.haveNeed, { material: view.name, have, need: n })}{short > 0 && `, ${say(COPY.short, { n: short })}`}</span>
            <span aria-hidden="true" className="nums inline-flex items-center gap-1">
              <MaterialIcon id={view.id} size={20} />{have}<span className="text-ink-3">/</span>{n}
              {short > 0 && <><i className="gear-hollow" />{say(COPY.short, { n: short })}</>}
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** What comes out, with how much of each. */
export function GainChips({ mats, c, drop, wait = 0 }: { mats: Counts; c: ContentIndex; drop?: boolean; wait?: number }) {
  return (
    <ul className="flex flex-wrap justify-center gap-2" data-testid="gains">
      {orderedCounts(mats, c).map(({ view, n }, i) => (
        <li key={view.id} className={cx('gear-chip gear-chip--big', drop && 'gear-a-drop')} style={drop ? { animationDelay: `${wait + i * 110}ms` } : undefined}>
          <MaterialIcon id={view.id} size={28} /><span className="nums font-bold">{n}</span><span>{view.name}</span>
        </li>
      ))}
    </ul>
  );
}

/** A gift note on its scrap of paper. Plain text, whole, in whatever script it came. */
export function PaperScrap({ giver, children, unfold }: { giver: string; children: string; unfold?: boolean }) {
  return (
    <figure className={cx('gear-paper', unfold && 'gear-a-unfold')}>
      <figcaption className="text-xs font-bold tracking-wide">{say(COPY.noteFrom, { giver })}</figcaption>
      <blockquote dir="auto" className="font-display text-lg wrap-anywhere whitespace-pre-wrap">{children}</blockquote>
    </figure>
  );
}

/** The giver looks over the edge of the card, waves and is gone. */
export function PeekingGiver({ id }: { id: string }) {
  const { mine, theirs } = useGear();
  const hero = [mine, theirs].find((b) => b?.hero.memberId === id)?.hero;
  return hero ? <span className="gear-peek" aria-hidden="true"><HeroPortrait look={hero.look} size={56} expression="grin" /></span> : null;
}

export const Heading = ({ children, side }: { children: ReactNode; side?: ReactNode }) => (
  <div className="flex items-center justify-between gap-3 px-1">
    <h2 className="font-display text-lg leading-tight font-semibold">{children}</h2>{side}
  </div>
);

export const RibbonGlyph = memo(function RibbonGlyph({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 6.6C6.2 3.2 1.6 2 1.4 4.9 1.3 7.6 5 8.6 8 7.6 11 8.6 14.7 7.6 14.6 4.9 14.4 2 9.8 3.2 8 6.6Z" />
      <path d="M7.4 7.6 4.2 13.8 6.5 13.2 7.6 15 8.6 8.2ZM8.6 7.6 11.8 13.8 9.5 13.2 8.4 15 7.4 8.2Z" />
    </svg>
  );
});
