// The small pieces: game icon, result card, comfort picker, ghost badge and the Kelp Tug rope.
import { useEffect, useId, useRef } from 'react';
import type { CSSProperties, KeyboardEvent } from 'react';
import { motion } from 'motion/react';
import { sfx } from '@/core/fx';
import { Avatar, Badge, Card, OtterAvatar, Switch, cx } from '@/core/ui';
import { getGame, getVariant } from '../catalog';
import { COMFORT_BLURB, copy } from '../copy';
import { useBeatPings, useComfort, usePartnerComfort } from '../hooks';
import { COMFORT_LEVELS } from '../logic/comfort';
import { PULL_MAX } from '../logic/rope';
import { detailFacts, formatScore } from '../logic/scores';
import type { ComfortPickerProps, GameIconProps, GhostBadgeProps, KelpRopeProps, KelpTugWeek, ResultCardProps } from '../types';
import { Clam, Crown } from './art';
import { ComfortMark, nameOf, useCalm, usePeople } from './common';

/** The game's emoji on a soft tile. Decorative: the title is always written beside it. */
export function GameIcon({ gameId, size = 44 }: GameIconProps) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex flex-none items-center justify-center rounded-control bg-play-soft leading-none"
      style={{ width: size, height: size, fontSize: size * 0.54 }}
    >
      {getGame(gameId).icon}
    </span>
  );
}

// ---------------------------------------------------------------- result card

/** A compact, spoiler-free card: with `sealed` the score is never drawn or read out. */
export function ResultCard({ gameId, variantId, score, detail, outcome, sealed, who }: ResultCardProps) {
  const { me, partner } = usePeople();
  const game = getGame(gameId);
  const variant = getVariant(gameId, variantId);
  const person = who === undefined ? undefined : who === me?.id ? me : who === partner?.id ? partner : undefined;
  const facts = sealed ? [] : detailFacts(detail);
  return (
    <Card variant="flat" padded="sm" className="min-w-0" data-testid="ak-result-card">
      <div className="flex items-center gap-3">
        {person ? <Avatar member={person} size={40} decorative /> : <GameIcon gameId={gameId} size={40} />}
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{person ? person.name : game.title}</p>
          <p className="truncate text-sm text-ink-2">{person ? `${game.title}, ${variant.title}` : variant.title}</p>
        </div>
        {sealed ? (
          <span className="flex flex-none items-center gap-1 text-sm font-bold text-ink-2" data-tone="play">
            <Clam open={false} still size={34} />
            {copy.sealed.label}
          </span>
        ) : score !== undefined ? (
          <span className="flex flex-none items-center gap-1 font-display text-xl nums">
            {outcome?.raftBest && <Crown />}
            {formatScore(variant.score, score)}
          </span>
        ) : null}
      </div>
      {(facts.length > 0 || (!sealed && outcome?.personalBest)) && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {!sealed && outcome?.raftBest ? <Badge tone="shell">{copy.results.raftBadge}</Badge>
            : !sealed && outcome?.personalBest ? <Badge tone="good">{copy.results.bestBadge}</Badge> : null}
          <DetailChips facts={facts} />
        </div>
      )}
    </Card>
  );
}

/** "Longest chain 7". Keys are written by the feature as plain words. */
export function DetailChips({ facts }: { facts: ReadonlyArray<[string, number | string]> }) {
  return facts.map(([key, value]) => (
    <Badge key={key} tone="neutral">
      {key} <span className="nums">{typeof value === 'number' ? value.toLocaleString() : value}</span>
    </Badge>
  ));
}

// ---------------------------------------------------------------- comfort

/** Three radio cards with the feature's own levers, and the partner's current pick shown openly. */
export function ComfortPicker({ gameId, describe }: ComfortPickerProps) {
  const [level, setLevel] = useComfort(gameId);
  const theirs = usePartnerComfort(gameId);
  const { partner } = usePeople();
  const [pings, setPings] = useBeatPings();
  const group = useRef<HTMLDivElement>(null);
  const hintId = useId();

  const onKey = (event: KeyboardEvent): void => {
    const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = (COMFORT_LEVELS.indexOf(level) + step + COMFORT_LEVELS.length) % COMFORT_LEVELS.length;
    setLevel(COMFORT_LEVELS[next]!);
    group.current?.querySelectorAll<HTMLButtonElement>('[role=radio]')[next]?.focus();
  };

  return (
    <div className="flex flex-col gap-3" data-tone="play">
      <p id={hintId} className="text-sm text-ink-2">{copy.comfort.lead}</p>
      <div ref={group} role="radiogroup" aria-label={copy.comfort.title} aria-describedby={hintId} className="flex flex-col gap-2.5" onKeyDown={onKey}>
        {COMFORT_LEVELS.map((option) => {
          const mine = option === level;
          return (
            <button
              key={option} type="button" role="radio" aria-checked={mine} tabIndex={mine ? 0 : -1}
              data-testid={`ak-comfort-${option}`}
              onClick={() => {
                sfx.play('tap');
                setLevel(option);
              }}
              className={cx(
                'rounded-card border-2 p-3.5 text-left transition-colors',
                mine ? 'border-tone bg-tone-soft' : 'border-line bg-surface',
              )}
            >
              <span className="flex items-center gap-2">
                <span className="font-display text-lg"><ComfortMark level={option} word /></span>
                {partner && theirs === option && (
                  <span className="ml-auto flex items-center gap-1.5 text-xs font-bold text-ink-2">
                    <Avatar member={partner} size={24} decorative />
                    {copy.comfort.theirs(partner.name)}
                  </span>
                )}
              </span>
              <span className="mt-0.5 block text-sm text-ink-2">{COMFORT_BLURB[option]}</span>
              <span className="mt-1.5 block">
                {describe(option).map((line) => (
                  <span key={line} className="flex gap-2 text-sm">
                    <span aria-hidden="true" className="text-tone">•</span>
                    {line}
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
      {partner && <Switch label={copy.comfort.ping(partner.name)} value={pings} onChange={setPings} />}
    </div>
  );
}

// ---------------------------------------------------------------- ghost badge

export function GhostBadge({ who, score, spec }: GhostBadgeProps) {
  const { me, partner } = usePeople();
  const person = who === me?.id ? me : partner;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-pill border border-dashed border-line-strong bg-surface py-0.5 pl-1 pr-2.5 text-sm font-bold text-ink-2">
      <span className="opacity-60"><OtterAvatar look={person?.otter} size={24} animated={false} /></span>
      <span className="sr-only">{nameOf(person)}, ghost</span>
      <span className="nums">{formatScore(spec ?? { unit: 'points', better: 'higher' }, score)}</span>
    </span>
  );
}

// ---------------------------------------------------------------- the rope

const ROPE_W = 300;
const STEP = 18;
const MID = ROPE_W / 2;
/** I stand on the left, so a pull toward me moves the flag left. */
const flagX = (pull: number): number => MID - Math.max(-PULL_MAX, Math.min(PULL_MAX, pull)) * STEP;

const ropeWave = (dy: number, flip: 1 | -1): string => {
  let d = `M8 ${20 + dy}`;
  for (let x = 8; x < ROPE_W - 8; x += 12) d += ` q6 ${-5 * flip * (((x - 8) / 12) % 2 ? -1 : 1)} 12 0`;
  return d;
};
const STRAND_A = ropeWave(0, 1);
const STRAND_B = ropeWave(0, -1);

/** The rope alone: 15 marks, the kelp flag, and a slide or a wobble when a knot has just been tied. */
export function RopeLine({ from, pull, wobble, still }: { from: number; pull: number; wobble?: boolean; still?: boolean }) {
  const target = flagX(pull);
  const start = flagX(from);
  return (
    <svg viewBox={`0 0 ${ROPE_W} 44`} className="block w-full" aria-hidden="true">
      {Array.from({ length: PULL_MAX * 2 + 1 }, (_, i) => {
        const x = MID + (i - PULL_MAX) * STEP;
        const centre = i === PULL_MAX;
        return <line key={i} x1={x} x2={x} y1={centre ? 8 : 13} y2={centre ? 32 : 27} stroke="var(--oh-line-strong)" strokeWidth={centre ? 2.5 : 1.5} strokeLinecap="round" />;
      })}
      <path d={STRAND_A} fill="none" stroke="color-mix(in srgb, var(--oh-shell) 62%, var(--oh-ink))" strokeWidth="5.5" strokeLinecap="round" />
      <path d={STRAND_B} fill="none" stroke="var(--oh-shell)" strokeWidth="4" strokeLinecap="round" />
      <motion.g
        initial={{ x: still ? target : start }}
        animate={{ x: wobble && !still ? [target, target - 7, target + 7, target - 4, target] : target }}
        transition={still ? { duration: 0 } : wobble ? { duration: 0.5 } : { type: 'spring', stiffness: 130, damping: 13 }}
      >
        <path d="M0 14 C-5 24 -3 30 0 41 C6 32 6 24 0 14 Z" fill="var(--oh-good)" />
        <path d="M0 14 C7 20 13 22 11 33 C5 30 1 24 0 14 Z" fill="color-mix(in srgb, var(--oh-good) 72%, var(--oh-ink))" />
        <circle cx="0" cy="19" r="6.5" fill="var(--oh-good)" stroke="var(--oh-surface)" strokeWidth="2" />
      </motion.g>
    </svg>
  );
}

function ropeWords(week: KelpTugWeek, me: string, partner: string): string {
  return `${me} ${copy.tug.knots(week.myKnots)}, ${partner} ${copy.tug.knots(week.partnerKnots)}. `
    + `${copy.tug.meter} ${Math.min(week.together, week.togetherGoal)} of ${week.togetherGoal}.`;
}

/** The week's rope: both knot counts, the flag, and the together meter below. */
export function KelpRope({ week, compact, animateKnot }: KelpRopeProps) {
  const { me, partner } = usePeople();
  const calm = useCalm();
  const filled = Math.min(week.together, week.togetherGoal);
  const slid = animateKnot && !calm;
  useEffect(() => {
    if (slid) sfx.tone(180, 0.2, { slideTo: 140, type: 'triangle', volume: 0.25 });
  }, [slid]);
  const from = animateKnot === 'mine' ? week.pull - 1 : animateKnot === 'theirs' ? week.pull + 1 : week.pull;
  return (
    <div className="w-full" role="img" aria-label={ropeWords(week, me?.name ?? 'You', nameOf(partner))} data-testid="ak-rope">
      <div aria-hidden="true">
        <div className="flex items-center gap-2">
          <Avatar member={me} size={compact ? 28 : 40} decorative />
          <div className="min-w-0 flex-1"><RopeLine from={from} pull={week.pull} still={calm} /></div>
          <Avatar member={partner} size={compact ? 28 : 40} decorative />
        </div>
        <div className="mt-0.5 flex justify-between text-sm font-bold text-ink-2 nums">
          <span>{copy.tug.knots(week.myKnots)}</span>
          <span>{copy.tug.knots(week.partnerKnots)}</span>
        </div>
        {!compact && (
          <div className={cx('mt-2 rounded-control px-3 py-2', week.togetherFull ? 'bg-pearl-soft' : 'bg-surface-2')}>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="font-bold">{copy.tug.meter}</span>
              <span className="flex gap-1.5">
                {Array.from({ length: week.togetherGoal }, (_, i) => (
                  <motion.span
                    key={i}
                    className={cx('block size-3.5 rounded-pill border-2', i < filled ? 'border-pearl bg-pearl' : 'border-line-strong')}
                    initial={false}
                    animate={week.togetherFull && !calm ? { y: [0, -5, 0] } : { y: 0 }}
                    transition={{ duration: 0.5, delay: i * 0.06 } as const}
                    style={{ display: 'block' } as CSSProperties}
                  />
                ))}
              </span>
            </div>
            {week.togetherFull && <p className="mt-0.5 text-sm text-ink-2">{copy.tug.full}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

