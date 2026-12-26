// After a clear: my stars one by one, the score, both partners side by side, what it opened, and what it earned.
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { celebrate, floatText, haptics, semitones, sfx } from '@/core/fx';
import { Button, Currency, OtterAvatar, Screen, cx } from '@/core/ui';
import type { RewardGrant } from '@/kits/arcade-kit';
import { useCalmEffects } from '@/kits/arcade-board-kit';
import { ALL_CHARTED_CAPPED } from '../../content/chapters';
import { OUTRO_LINES, pick } from '../../content/copy';
import { GAME_ID } from '../../logic/constants';
import { useClaims, type Voyage } from '../../data/store';
import { campaignLen, chapterOf, chartLevel, isLevel, isOpenSea, lastLevelOf } from '../../logic/levels';
import { ChapterCard } from '../ChapterCard';
import { GoldPin, StarColumns, StarIcon, StarRow, fmt, starsWord } from '../bits';
import { placeName } from './Intro';
import type { Cleared } from './Play';

const STAR_GAP_MS = 250;
const COUNT_MS = 700;
const SHORT_PX = 780;

function useCount(target: number, calm: boolean): number {
  const [value, setValue] = useState(calm ? target : 0);
  useEffect(() => {
    if (calm) { setValue(target); return undefined; }
    let raf = 0;
    const start = performance.now();
    const tick = (at: number): void => {
      const p = Math.min(1, Math.max(0, (at - start) / COUNT_MS));
      setValue(Math.round(target * (1 - (1 - p) ** 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, calm]);
  return value;
}

/** Each kind of moment as one amount, however many receipts it came in. */
function totals(grants: readonly RewardGrant[]): { shells: number; pearls: number } {
  return grants.reduce((t, g) => ({ shells: t.shells + g.shells, pearls: t.pearls + g.pearls }), { shells: 0, pearls: 0 });
}

export function Outro({ n, done, voyage, grants, onNext, onAgain, onChart }: {
  n: number; done: Cleared; voyage: Voyage; grants: readonly RewardGrant[];
  onNext(): void; onAgain(): void; onChart(): void;
}) {
  const { summary, bonus } = done;
  const { run, before, after } = summary;
  const { me, partner, chart } = voyage;
  const name = partner?.name ?? 'your partner';
  const calm = useCalmEffects();
  const [lit, setLit] = useState(calm ? run.stars : 0);
  const starBox = useRef<HTMLDivElement>(null);
  const pearlLine = useRef<HTMLSpanElement>(null);
  const score = useCount(run.score, calm);
  const theirs = chart.marks.get(n)?.theirs ?? summary.theirs;
  const chapter = chapterOf(n);
  const finishedIsland = summary.opened && !isOpenSea(n) && n === lastLevelOf(chapter, campaignLen());
  // On a short phone, or when an island's card has to fit as well, the stars take less room.
  const [short] = useState(() => window.innerHeight < SHORT_PX);
  const small = short || finishedIsland;
  const hasNext = isLevel(n + 1);
  const { shells, pearls } = totals(grants);

  // An Open Sea level takes a moment to chart; the next one can be ready by the time it is wanted.
  useEffect(() => {
    if (hasNext) chartLevel(n + 1).catch((err: unknown) => { console.warn(`${GAME_ID}: chart ahead`, err); });
  }, [hasNext, n]);

  useEffect(() => {
    if (calm) { sfx.play('success'); haptics.success(); return undefined; }
    const timers = Array.from({ length: run.stars }, (_, i) => setTimeout(() => {
      setLit(i + 1);
      sfx.tone(587 * semitones(i * 4), 0.28);
      haptics.light();
      if (i === 2) celebrate('stars', { origin: starBox.current, sound: true });
    }, 300 + i * STAR_GAP_MS));
    return () => timers.forEach(clearTimeout);
  }, [run.stars, calm]);

  // The island's card counts as seen here, once its keyed moments are safely with the server.
  useClaims(voyage.map, finishedIsland);

  const pearled = useRef(false);
  useEffect(() => {
    if (pearls <= 0 || pearled.current) return;
    pearled.current = true;
    if (!calm) celebrate('pearls', { origin: pearlLine.current, count: 18 });
    sfx.play('pearl');
    haptics.success();
    floatText(`+${pearls}`, pearlLine.current, { color: 'var(--oh-pearl)' });
  }, [pearls, calm]);

  const facts: Array<{ key: string; text: string; pin?: boolean }> = [];
  if (summary.newBest) facts.push({ key: 'best', text: 'New best for you.' });
  else if (before && (run.stars < before.stars || run.score < before.best)) facts.push({ key: 'stays', text: `Your best stays ${after.stars} ★.` });
  if (summary.opened && hasNext) facts.push({ key: 'open', text: partner ? `Level ${n + 1} is open for you both.` : `Level ${n + 1} is open.` });
  if (summary.pairedNow) facts.push({ key: 'paired', text: 'Paired! You have both cleared this one.', pin: true });
  if (run.helped) facts.push({ key: 'helped', text: `With a paw from ${name}.` });

  return (
    <Screen
      title={`Level ${n}`} subtitle={placeName(n)} back={onChart} tone="play"
      footer={(
        <div className="flex flex-col gap-2">
          {hasNext ? <Button block size="lg" onClick={onNext}>Next level</Button> : <p className="text-center font-bold">{ALL_CHARTED_CAPPED}</p>}
          <div className="flex gap-2">
            <Button className="flex-1" variant="secondary" onClick={onAgain}>Dip again</Button>
            <Button className="flex-1" variant="secondary" onClick={onChart}>Chart</Button>
          </div>
        </div>
      )}
    >
      <div className={cx('flex flex-col pb-4', small ? 'gap-3 pt-1' : 'gap-5 pt-3')} data-testid="sgv-outro">
        <div className={cx('flex flex-col items-center text-center', small ? 'gap-1' : 'gap-2')}>
          {!finishedIsland && <OtterAvatar look={me.otter} size={short ? 60 : 84} mood={run.stars === 3 ? 'excited' : 'happy'} animated={!calm} />}
          <div ref={starBox} className="flex items-end gap-1" role="img" aria-label={`${starsWord(run.stars)} this time`}>
            {[1, 2, 3].map((i) => (
              <motion.span
                key={`${i}.${i <= lit}`} className={cx(i === 2 && '-translate-y-2')}
                initial={i <= lit && !calm ? { scale: 0.2, rotate: -40 } : false} animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 14 }}
              >
                <StarIcon on={i <= lit} size={(i === 2 ? 60 : 50) - (small ? 10 : 0)} />
              </motion.span>
            ))}
          </div>
          <p className={cx('font-display leading-none nums', small ? 'text-4xl' : 'text-5xl')} data-testid="sgv-score" data-score={run.score}>
            <span aria-hidden="true">{fmt(score)}</span><span className="sr-only">{fmt(run.score)} points</span>
          </p>
          {bonus > 0 && <p className="text-sm font-bold text-ink-2 nums">Bright finish +{fmt(bonus)}</p>}
          {!finishedIsland && <p className={cx('text-balance text-ink-2', !small && 'text-lg')}>{pick(OUTRO_LINES[run.stars], run.score)}</p>}
        </div>

        {finishedIsland && <ChapterCard chapter={chapter} voyage={voyage} />}

        {facts.length > 0 && (
          <ul className="flex flex-col items-center gap-2" data-testid="sgv-facts">
            {facts.map((f, i) => (
              <motion.li
                key={f.key} className={cx('flex items-center gap-2 rounded-pill px-4 py-1.5 text-center font-bold text-balance', f.pin ? 'bg-shell-soft' : 'bg-surface')}
                initial={calm ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: calm ? 0 : 0.5 + i * 0.15 }}
              >
                {f.pin && (
                  <motion.span initial={calm ? false : { y: -36, scale: 1.8 }} animate={{ y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 13, delay: calm ? 0 : 0.8 }}>
                    <GoldPin size={26} />
                  </motion.span>
                )}
                {f.text}
              </motion.li>
            ))}
          </ul>
        )}

        {(shells > 0 || pearls > 0) && (
          <div className="flex items-center justify-center gap-3" data-testid="sgv-rewards">
            {shells > 0 && <Currency kind="shells" amount={shells} signed pill />}
            {pearls > 0 && <span ref={pearlLine}><Currency kind="pearls" amount={pearls} signed pill /></span>}
          </div>
        )}

        <StarColumns
          me={me} partner={partner} mine={after} theirs={theirs}
          mineLine={(
            <>
              <StarRow n={run.stars} size={22} label={`${starsWord(run.stars)} this time`} />
              <span className="text-sm text-ink-2 nums">Best {after.stars} ★ · {fmt(after.best)}</span>
            </>
          )}
        />
      </div>
    </Screen>
  );
}
