import { useEffect, useState, type CSSProperties, type JSX } from 'react';
import { sfx } from '@/core/fx';
import { cx } from '@/core/ui';
import { Fx } from '@/kits/rpg-art';
import type { CheckBand } from '@/kits/rpg-engine';
import { useRpgUi } from './context';
import { BAND_INFO, COPY, say } from './copy';
import { diceLayout, plainBand, rollSentence, sumLine, validDice } from './dice';
import { useMotionMode, useTimeline, type Beat } from './motion';
import { warnOnce } from './num';
import { rpgHaptics, rpgSfx } from './sfx';
import { SkipButton } from './Skip';
import type { DiceTrayProps } from './types';

const PIPS: Record<number, [number, number][]> = {
  1: [[24, 24]], 2: [[14, 14], [34, 34]], 3: [[13, 13], [24, 24], [35, 35]], 4: [[14, 14], [34, 14], [14, 34], [34, 34]],
  5: [[13, 13], [35, 13], [24, 24], [13, 35], [35, 35]], 6: [[14, 12], [34, 12], [14, 24], [34, 24], [14, 36], [34, 36]],
};
function DieFace({ face }: { face: number }): JSX.Element {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" className="rpgu-die" aria-hidden="true" data-face={face}>
      <path d="M12 1.5C20 .8 29 .9 37 1.6c6 .5 9 3.5 9.5 9.4.6 8.5.5 18-.1 26-.5 6-3.5 9-9.4 9.4-8.5.7-17.5.7-26 0C5 46 2 43 1.5 37 .9 28.5 1 19.5 1.6 11 2 5 5.5 2 12 1.5z" fill="var(--oh-surface)" stroke="var(--oh-line-strong)" strokeWidth="1.5" />
      {(PIPS[face] ?? []).map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={face === 1 ? 5.5 : 4.2} fill="var(--oh-ink)" />)}
    </svg>
  );
}

const TICK = 70;
/** Faces follow a fixed sequence while tumbling, so both phones and every test see the same roll. */
function Tumbling({ final, index }: { final: number; index: number }): JSX.Element {
  const [k, setK] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setK((n) => n + 1), TICK);
    return () => clearInterval(timer);
  }, []);
  return <DieFace face={((final + k * (2 * index + 1)) % 6) + 1} />;
}

function CountUp({ to, run }: { to: number; run: boolean }): JSX.Element {
  const [n, setN] = useState(run ? 0 : to);
  useEffect(() => {
    if (!run) {
      setN(to);
      return undefined;
    }
    const started = performance.now();
    const timer = setInterval(() => {
      const f = Math.min(1, (performance.now() - started) / 200);
      setN(Math.round(to * f));
      if (f === 1) clearInterval(timer);
    }, 25);
    return () => clearInterval(timer);
  }, [to, run]);
  return <span className="font-display text-xl font-semibold">{n}</span>;
}

const RIBBON: Record<CheckBand, [string, string]> = {
  setback: ['var(--oh-ink-2)', 'var(--oh-surface)'], mixed: ['var(--oh-shell)', 'var(--oh-shell-ink)'],
  clean: ['var(--oh-good)', 'var(--oh-good-ink)'], flourish: ['var(--oh-pearl)', 'var(--oh-pearl-ink)'],
};
const LAND = [600, 750, 900];
const CALM_LAND = [40, 90, 140];

export function DiceTray(p: DiceTrayProps): JSX.Element {
  const { dice, kept, modifier, band, onSettled, modifierParts, instant = false, note } = p;
  const ok = validDice(dice);
  const mode = useMotionMode();
  const ui = useRpgUi();
  const quiet = p.quiet ?? ui.quiet;
  const calm = mode === 'calm';
  const three = dice.length === 3;
  const landings = (calm ? CALM_LAND : LAND).slice(0, dice.length);
  const last = LAND[dice.length - 1] ?? 0;
  const asideAt = last + 200;
  const totalAt = three ? asideAt + 200 : last + 200;
  const bandAt = totalAt + 300;

  const beats: Beat[] = [];
  if (ok && !instant) {
    const loud = (run: () => void) => (): void => { if (!quiet) run(); };
    beats.push({ at: 0, run: loud(() => rpgSfx.dice()) });
    for (const at of landings) {
      beats.push({ at, run: () => {
        if (!quiet) sfx.play('place');
        if (!quiet) rpgHaptics.die();
      } });
    }
    if (!calm) beats.push({ at: asideAt }, { at: totalAt });
    beats.push({ at: calm ? 200 : bandAt, run: () => {
      if (!quiet && (band === 'clean' || band === 'flourish')) sfx.play('success');
      if (!quiet && band === 'flourish') rpgHaptics.flourish();
    } });
  }
  const key = p.rollKey ?? `${dice.join('')}:${kept.join('')}`;
  const line = useTimeline({ armKey: key, beats, end: calm ? 300 : bandAt + 200, instant: instant || mode === 'quick' || !ok, onEnd: onSettled });
  const moving = mode === 'normal' && !instant;
  const at = calm ? Infinity : line.t; // calm: faces, total and ribbon are there from the start; only the callback waits
  const sentence = rollSentence(dice, kept, modifier, band);

  const total = kept[0] + kept[1] + modifier;
  if (!ok) {
    warnOnce(`dice ${JSON.stringify(dice)} are not two or three faces from 1 to 6`);
    return <p className="rounded-card bg-surface-2 p-4 text-center font-semibold">{sentence}</p>;
  }
  if (plainBand(total) !== band) warnOnce(`band "${band}" differs from the plain rule for a total of ${total}`);
  if (modifierParts?.length && modifierParts.reduce((n, m) => n + m.value, 0) !== modifier) warnOnce('modifierParts do not add up to the modifier');

  const faces = diceLayout(dice, kept);
  const settled = !line.playing;
  return (
    <div className="rpgu-tray" onClick={line.playing ? line.skip : undefined}>
      <div className={cx('flex justify-center gap-3', calm && line.playing && 'rpgu-fade')} style={{ paddingBottom: three ? 14 : 0 }}>
        {faces.map((d, i) => {
          const landed = at >= LAND[i];
          const aside = !d.kept && at >= asideAt;
          return (
            <span
              key={`${key}-${i}`} data-die={d.kept ? 'kept' : 'aside'} data-aside={aside || undefined}
              className={cx('relative flex flex-col items-center', moving && 'rpgu-a-aside')} style={{ opacity: aside ? 0.45 : 1, ...(aside && !moving && { marginTop: 16, marginBottom: -16 }) }}
            >
              <span className={cx(moving && !landed && 'rpgu-a-tumble', moving && landed && line.playing && 'rpgu-a-land')}>
                {landed ? <DieFace face={d.face} /> : <Tumbling final={d.face} index={i} />}
              </span>
              {aside && <span className="absolute top-full mt-0.5 text-xs font-bold whitespace-nowrap text-ink">{say(COPY.setAside)}</span>}
            </span>
          );
        })}
      </div>
      <div className="mt-2 flex min-h-8 flex-wrap items-center justify-center gap-x-1.5" style={{ visibility: at >= totalAt ? 'visible' : 'hidden' }}>
        <span className="nums font-semibold text-ink-2">{sumLine(kept, modifier)}</span>
        {at >= totalAt && <CountUp key={key} to={total} run={moving && line.playing} />}
        {modifierParts && modifierParts.length > 0 && (
          <span className="w-full text-xs font-semibold text-ink-2">{modifierParts.map((m) => `${m.label} ${m.value < 0 ? '-' : '+'}${Math.abs(m.value)}`).join(' · ')}</span>
        )}
      </div>
      <div className="relative mt-1.5 min-h-14" data-testid="band">
        {at >= bandAt && (
          <>
            <span className={cx('rpgu-ribbon', moving && line.playing && 'rpgu-a-unroll')} style={{ '--ribbon': RIBBON[band][0], '--ribbon-ink': RIBBON[band][1] } as CSSProperties}>{BAND_INFO[band].label}</span>
            <span className="mt-1 block text-sm leading-snug font-semibold">{BAND_INFO[band].line}</span>
            {moving && band === 'flourish' && line.playing && <Fx kind="spark" at={[50, 30]} size={120} />}
          </>
        )}
      </div>
      {note && at >= bandAt && <p className="text-sm font-bold text-ink-2">{note}</p>}
      <p className="oh-sr" aria-live="polite">{settled ? sentence : ''}</p>
      {line.playing && mode === 'normal' && <SkipButton onSkip={line.skip} />}
    </div>
  );
}
