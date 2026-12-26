import { useState, type CSSProperties, type JSX, type ReactNode } from 'react';
import { cx } from '@/core/ui';
import { HeroPortrait } from '@/kits/rpg-art';
import { COPY, say } from './copy';
import { cleanName } from './fmt';
import { graphemes } from './graphemes';
import { ArrowGlyph, OtherPawGlyph, PawGlyph, TwoPawsGlyph } from './glyphs';
import { useBusy, useMotionMode } from './motion';
import { useRpgUiPrefs } from './context';
import { SkipButton } from './Skip';
import { tintOf } from './tint';
import { useTypewriter } from './typewriter';
import type { SceneChoice, SceneFrameProps } from './types';

const TONE_GLYPH = { me: PawGlyph, partner: OtherPawGlyph, both: TwoPawsGlyph, info: null } as const;

function ChoiceRow({ choice, busy, onPick, lively }: { choice: SceneChoice; busy: boolean; onPick(): void; lively: boolean }): JSX.Element {
  const [nudge, setNudge] = useState(0);
  const tone = choice.tone ?? 'info';
  const Glyph = TONE_GLYPH[tone];
  return (
    <button
      type="button" aria-disabled={choice.disabled || undefined} aria-busy={busy || undefined} data-busy={busy || undefined}
      className={cx('rpgu-choice rpgu-press', lively && !choice.disabled && 'rpgu-a-press')} onClick={() => (choice.disabled ? setNudge((n) => n + 1) : onPick())}
    >
      <span key={nudge} className={cx('min-w-0 flex-[1_1_9rem] wrap-anywhere', nudge > 0 && lively && 'rpgu-a-wiggle')}>{choice.label}</span>
      {choice.tag && <span className="rpgu-tag" data-tone={tone === 'info' ? undefined : tone} data-choice-tone={tone}>{Glyph && <Glyph size={14} />}{choice.tag}</span>}
    </button>
  );
}

export function SceneFrame(p: SceneFrameProps): JSX.Element {
  const { regionId, speaker, text, choices, onChoice, onNext, portrait, backdrop, side = 'left', voice = 'plain', formTitle, children } = p;
  const mode = useMotionMode();
  const { typewriter } = useRpgUiPrefs();
  const lively = mode === 'normal';
  const type = useTypewriter(text, p.textKey ?? text, lively && typewriter);
  const { busy, press } = useBusy(JSON.stringify([p.textKey, text, choices]));
  const tint = tintOf(regionId, p.tint) ?? 'var(--oh-adventure)';
  const hasChoices = Boolean(choices?.length);
  const canNext = !hasChoices && onNext !== undefined;
  const advance = (): void => {
    if (!type.done) type.finish();
    else if (canNext && press('next')) onNext();
  };

  const name = speaker ? cleanName(speaker.name, 40) : '';
  let face: ReactNode = null;
  if (speaker) {
    face = portrait ?? (speaker.hero
      ? <HeroPortrait look={speaker.hero} size={64} title={name} />
      : <span className="grid size-full place-items-center font-display text-2xl font-semibold" style={{ background: `color-mix(in oklab, ${tint} 24%, var(--oh-surface))` }} aria-hidden="true">{graphemes(name)[0]?.toUpperCase() ?? '·'}</span>);
  }
  const words = (
    <span aria-hidden="true"><span>{type.shown}</span>{type.rest && <span style={{ visibility: 'hidden' }}>{type.rest}</span>}</span>
  );
  return (
    <div className="rpgu-scene" style={{ '--scene-bg': `linear-gradient(color-mix(in oklab, ${tint} 34%, var(--oh-surface)), color-mix(in oklab, ${tint} 12%, var(--oh-surface)))`, '--rpg-tint': tint } as CSSProperties}>
      <div className="rpgu-backdrop" aria-hidden={backdrop ? undefined : true}>
        {backdrop ?? (
          <svg className="absolute inset-0 size-full" viewBox="0 0 360 180" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
            <circle cx="282" cy="52" r="24" className="fill-surface opacity-75 dark:fill-ink dark:opacity-50" />
            <path d="M0 122q45-30 90 0t90 0 90 0 90 0v58H0z" fill={tint} opacity=".22" /><path d="M-30 146q45-26 90 0t90 0 90 0 90 0 90 0v40H-30z" fill={tint} opacity=".3" />
          </svg>
        )}
      </div>
      {speaker && (
        <div className="rpgu-speaker" data-side={side}>
          <span className="rpgu-portrait">{face}</span><span className="rpgu-plate">{name}</span>
        </div>
      )}
      <div className="relative">
        <div
          role="group" aria-label={text} data-voice={voice} data-tail={speaker && voice === 'plain' ? side : undefined} onClick={advance}
          className={cx('rpgu-bubble', voice === 'yarn' && lively && 'rpgu-a-crooked', !speaker && voice === 'plain' && 'text-center')}
        >
          {voice === 'form' ? (
            <>
              <div className="rpgu-form-head"><span>{formTitle ?? say(COPY.formTitle)}</span><OtherPawGlyph size={22} /></div>
              <div className="rpgu-form-body">{words}</div>
            </>
          ) : words}
        </div>
        {!type.done && !hasChoices && !canNext && <SkipButton onSkip={type.finish} />}
      </div>
      {children}
      {hasChoices && (
        <div className="relative">
          <div className={cx('flex flex-col gap-2', type.done && lively && 'rpgu-fade')} style={type.done ? undefined : { visibility: 'hidden' }}>
            {choices?.map((c) => (
              <ChoiceRow key={c.id} choice={c} lively={lively} busy={busy === c.id} onPick={() => { if (type.done && press(c.id)) onChoice?.(c.id); }} />
            ))}
          </div>
          {!type.done && <SkipButton onSkip={type.finish} className="top-0 bottom-auto" />}
        </div>
      )}
      {canNext && (
        <button type="button" className="rpgu-press flex min-h-11 min-w-11 items-center gap-1.5 self-end rounded-pill bg-primary-soft px-4 font-bold text-ink" aria-busy={busy === 'next' || undefined} onClick={advance}>
          {say(COPY.next)}<span className={cx('inline-flex', lively && type.done && 'rpgu-a-bob')}><ArrowGlyph dir="right" size={16} /></span>
        </button>
      )}
    </div>
  );
}
