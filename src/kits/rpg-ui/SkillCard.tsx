import type { JSX } from 'react';
import { cx } from '@/core/ui';
import { SkillIcon } from '@/kits/rpg-art';
import type { MarkId, SkillDef } from '@/kits/rpg-engine';
import { FocusPips } from './bars';
import { MarkFace, SpeedTag, Tag } from './chips';
import { COPY, MARK_INFO, say } from './copy';
import { CheckGlyph, LockGlyph, SparkGlyph } from './glyphs';
import { useMotionMode } from './motion';
import { whole } from './num';
import { skillMarks } from './skill-view';
import type { SkillCardProps } from './types';

const TARGET: Record<SkillDef['target'], string> = {
  foe: say(COPY.targetFoe), allFoes: say(COPY.targetAllFoes), partner: say(COPY.targetPartner), self: say(COPY.targetSelf), party: say(COPY.targetParty),
};

function Cost({ cost, short }: { cost: number; short: boolean }): JSX.Element {
  if (cost === 0) return <span className="text-xs font-bold text-ink-2">{say(COPY.free)}</span>;
  return <span className={cx('inline-flex', short && 'rounded-pill bg-warn-soft px-1 py-0.5')}><FocusPips value={cost} max={cost} size="sm" /></span>;
}

function Marks({ word, marks, hot, dense }: { word: string; marks: MarkId[]; hot?: boolean; dense?: boolean }): JSX.Element | null {
  if (marks.length === 0) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1 gap-y-0.5 text-xs font-bold text-ink-2">
      {word}
      {marks.map((m) => (
        <span key={m} className="inline-flex items-center gap-0.5">
          <MarkFace mark={m} size="sm" />{dense ? <span className="oh-sr">{MARK_INFO[m].label}</span> : <span className="text-ink">{MARK_INFO[m].label}</span>}
        </span>
      ))}
      {hot && <Tag tone="shell"><SparkGlyph size={10} />{say(COPY.cashesNow)}</Tag>}
    </span>
  );
}

export function SkillCard({ skill, affordable, selected, preview, onPress, dense, hot, locked }: SkillCardProps): JSX.Element {
  const { applies, cashes } = skillMarks(skill);
  const short = affordable === false && !locked;
  const dim = short || Boolean(locked);
  const mode = useMotionMode();
  const cost = locked
    ? <span className="inline-flex items-center gap-1 text-xs font-bold text-ink-2"><LockGlyph size={12} />{say(COPY.levelWord, { n: whole(locked.level) })}</span>
    : <Cost cost={whole(skill.cost, 0, 9)} short={short} />;
  const marks = (applies.length > 0 || cashes.length > 0) && (
    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
      <Marks word={say(COPY.sets)} marks={applies} dense={dense} />
      <Marks word={say(COPY.cashes)} marks={cashes} hot={hot} dense={dense} />
    </span>
  );
  const needs = short && <Tag>{say(COPY.needsFocus)}</Tag>;
  const inner = (
    <>
      {dense ? (
        <span className="rpgu-dense">
          <span className={cx('flex min-w-0 items-center gap-1.5', dim && 'opacity-60')}>
            <SkillIcon id={skill.icon} size={32} dim={dim} />
            <span className="min-w-0 flex-1 truncate font-display text-[0.9375rem] leading-tight font-semibold">{skill.name}</span>
          </span>
          <span className="flex flex-wrap items-center gap-1.5">{cost}<SpeedTag speed={skill.speed} size="sm" />{needs}</span>
          <span className="text-xs leading-tight text-ink-2">{TARGET[skill.target]}</span>
          {marks}
          {preview && <span className="text-xs leading-tight font-bold text-ink-2">{preview}</span>}
        </span>
      ) : (
        <span className="flex flex-col gap-2 p-3.5">
          <span className="flex items-center gap-2.5">
            <span className={cx('flex min-w-0 flex-1 items-center gap-2.5', dim && 'opacity-60')}>
              <SkillIcon id={skill.icon} size={40} dim={dim} />
              <span className="min-w-0">
                <span className="block font-display text-lg leading-tight font-semibold">{skill.name}</span>
                <span className="block text-sm text-ink-2">{TARGET[skill.target]}</span>
              </span>
            </span>
            <span className="flex flex-none flex-col items-end gap-1">{cost}<SpeedTag speed={skill.speed} size="sm" />{needs}</span>
          </span>
          {marks}
          <span className="text-[0.9375rem] leading-snug">{skill.desc}</span>
          {preview && <span className="text-sm leading-snug font-bold text-ink-2">{preview}</span>}
        </span>
      )}
      {selected && <span className="rpgu-card__check"><CheckGlyph size={14} /><span className="oh-sr">{say(COPY.selected)}</span></span>}
    </>
  );
  const cls = cx('rpgu-card', dense && 'h-full');
  if (!onPress) return <div className={cls} data-selected={selected || undefined}>{inner}</div>;
  return (
    <button type="button" className={cx(cls, 'rpgu-press', mode === 'normal' && 'rpgu-a-press')} data-selected={selected || undefined} aria-pressed={selected} onClick={() => onPress()}>{inner}</button>
  );
}
