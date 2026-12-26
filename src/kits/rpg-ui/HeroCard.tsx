import type { JSX, ReactNode } from 'react';
import { cx } from '@/core/ui';
import { CallingCrest, HeroPortrait } from '@/kits/rpg-art';
import { FocusPips, MAX_FOCUS, PoiseBar, poiseText } from './bars';
import { Tag } from './chips';
import { CALLING_LABEL, COPY, STAT_LABEL, TRAIT_LABEL, TRAIT_ORDER, say } from './copy';
import { cleanName } from './fmt';
import { Keep, RopeEnd } from './glyphs';
import { useMotionMode } from './motion';
import { whole } from './num';
import type { HeroCardProps } from './types';

export function HeroCard({ build, stats, level, compact, onPress, me, poise, focus, heldByFray, expression }: HeroCardProps): JSX.Element {
  const name = cleanName(build.name) || say(COPY.tender);
  const calling = CALLING_LABEL[build.calling];
  const lv = whole(level);
  const mode = useMotionMode();
  const face = expression ?? (poise?.frazzled ? 'oops' : 'calm');
  const portrait = (size: number): JSX.Element => (
    <Keep><HeroPortrait look={build.look} size={size} ring={build.look.palette.accent} expression={face} title={`${name}, ${calling}`} /></Keep>
  );
  const crest = <Keep><CallingCrest calling={build.calling} size={22} /></Keep>;
  const badge = <span className="rpgu-tag nums flex-none" data-size="sm" data-tone="shell">{say(COPY.level, { n: lv })}</span>;
  const tags = (
    <>
      {me && <Tag tone="me">{say(COPY.you)}</Tag>}
      {heldByFray && (
        <span className="inline-flex flex-none items-center" title={say(COPY.heldByFray)}><RopeEnd size={20} /><span className="oh-sr">{say(COPY.heldByFray)}</span></span>
      )}
    </>
  );
  const bar = (size: 'sm' | 'md'): ReactNode => poise && (
    <PoiseBar value={poise.value} max={stats.maxPoise} cover={poise.cover} frazzled={poise.frazzled} size={size} label={name} />
  );

  const body = compact ? (
    <span className="flex min-h-14 items-center gap-2.5 px-3 py-2">
      {portrait(40)}
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="rpgu-hero-name">
            <span className="truncate font-display text-base leading-tight font-semibold">{name}</span>
            {tags}
          </span>
          {crest}
          {badge}
        </span>
        {(poise || focus !== undefined) && (
          <span className="flex items-center gap-2.5">
            <span className="min-w-0 flex-1">{bar('sm')}</span>
            {focus !== undefined && <FocusPips value={focus} size="sm" />}
          </span>
        )}
      </span>
    </span>
  ) : (
    <span className="flex flex-col gap-3 p-4">
      <span className="flex flex-wrap items-center gap-3">
        {portrait(56)}
        <span className="min-w-[min(100%,8rem)] flex-1">
          <span className="block font-display text-xl leading-tight font-semibold wrap-break-word">{name}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm font-bold text-ink-2">{crest}{calling}{(me || heldByFray) && <span className="flex items-center gap-1.5">{tags}</span>}</span>
        </span>
        {badge}
      </span>
      {(poise || focus !== undefined) && <span className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="min-w-[min(100%,10rem)] flex-1">{bar('md')}</span>{focus !== undefined && <FocusPips value={focus} />}</span>}
      <span className="flex flex-wrap gap-2">
        {([['poise', stats.maxPoise], ['power', stats.power], ['ward', stats.ward]] as const).map(([id, n]) => (
          <span key={id} className="flex flex-[1_1_3.25rem] flex-col items-center rounded-control bg-surface-2 px-1 py-1.5">
            <span className="nums font-display text-lg leading-tight font-semibold">{whole(n)}</span>
            <span className="text-xs font-bold text-ink-2">{STAT_LABEL[id]}</span>
          </span>
        ))}
      </span>
      <span className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-x-4 gap-y-1">
        {TRAIT_ORDER.map((t) => {
          const n = whole(stats.traits[t] ?? 0, 0, 99);
          return (
            <span key={t} className="flex min-h-7 flex-wrap items-center gap-x-2 text-sm font-bold">
              <span className="flex-1">{TRAIT_LABEL[t]}</span>
              <span className="ml-auto flex items-center gap-2">
                <span className="inline-flex gap-1" aria-hidden="true">
                  {[0, 1, 2, 3].map((i) => <span key={i} className={cx('size-2.5 rounded-full', i < n ? 'bg-adventure' : 'border-[1.5px] border-line-strong')} />)}
                </span>
                <span className="nums w-3 text-right">{n}</span>
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
  const who = `${name}, ${calling}, ${say(COPY.levelLong, { n: lv })}`;
  if (!onPress) return <div className="rpgu-card" role="group" aria-label={who}>{body}</div>;
  // A button's label replaces everything inside it, so the live values are part of the label.
  const live = [
    poise && poiseText({ value: poise.value, max: stats.maxPoise, cover: poise.cover, frazzled: poise.frazzled }),
    focus !== undefined && say(COPY.focus, { value: whole(focus, 0, MAX_FOCUS), max: MAX_FOCUS }), heldByFray && say(COPY.heldByFray),
  ].filter(Boolean);
  return (
    <button type="button" className={cx('rpgu-card rpgu-press', mode === 'normal' && 'rpgu-a-press')} aria-label={[who, ...live].join(', ')} onClick={() => onPress()}>
      {body}
    </button>
  );
}
