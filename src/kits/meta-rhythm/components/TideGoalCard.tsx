// This week's tide (spec 4.6): water climbing a beach past three buoys. One pooled number, never a split.
import { useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import { Card, IconButton } from '@/core/ui';
import { dateLabel } from '@/core/copy';
import { usePref } from '@/core/prefs';
import { onMoment } from '../ceremonies';
import { PREFS } from '../config';
import { weekdayOf } from '../daykey';
import { useLocalDay, useTideGoal } from '../hooks';
import { t } from '../strings';
import type { TideGoalView } from '../types';
import { sounds } from './sound';
import { useSurface } from './surface';
import { BUOYS, HIGH, LOW, W, sandY, waterLevel } from './water';
import './rhythm.css';

const H = 132;

const wave = (amp: number, len: number): string => {
  let d = `M-80 0`;
  for (let x = -80; x < W + 80; x += len) d += `q${len / 4} ${-amp} ${len / 2} 0t${len / 2} 0`;
  return `${d}V200H-80Z`;
};

function Beach({ points, tiers, bobbing }: { points: number; tiers: TideGoalView['tiers']; bobbing: number }) {
  const level = waterLevel(points, tiers);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full rounded-[1rem]" aria-hidden="true">
      <rect width={W} height={H} fill="var(--oh-cove-soft)" />
      <circle cx="42" cy="30" r="13" fill="var(--oh-select)" opacity="0.75" />
      <path d="M128 22q7-7 14 0q7-7 14 0M112 12q5-5 10 0q5-5 10 0" fill="none" stroke="var(--oh-ink-3)" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
      <g className="mr-water" style={{ transform: `translateY(${level - 5}px)` }}>
        <path className="mr-wave mr-wave--back" d={wave(6, 80)} fill="var(--oh-cove)" opacity="0.32" />
      </g>
      <path d={`M0 ${LOW}C70 ${LOW - 16} 90 ${sandY(100) + 2} 160 ${sandY(160)}S270 ${sandY(270) + 2} ${W} ${HIGH}V${H}H0Z`} fill="var(--oh-shell-soft)" />
      <path d={`M0 ${LOW}C70 ${LOW - 16} 90 ${sandY(100) + 2} 160 ${sandY(160)}S270 ${sandY(270) + 2} ${W} ${HIGH}`} fill="none" stroke="var(--oh-shell)" strokeWidth="1.5" opacity="0.45" />
      <g className="mr-water" style={{ transform: `translateY(${level}px)` }}>
        <path className="mr-wave" d={wave(4, 80)} fill="var(--oh-cove)" opacity="0.62" />
      </g>
      {BUOYS.map((x, i) => {
        const reached = points >= tiers[i]!;
        const y = reached ? level + 3 : sandY(x) + 2;
        return (
          <g key={x} className="mr-buoy" style={{ transform: `translate(${x}px, ${y}px) rotate(${reached ? 0 : 17}deg)` }}>
            <g className={bobbing === i + 1 || bobbing === 4 ? 'mr-buoy--bob' : undefined}>
              {reached && <circle cx="0" cy="-26" r="13" fill="var(--oh-select)" opacity="0.45" />}
              <path d="M-7.5 -3L-3.4 -21H3.4L7.5 -3Z" fill={reached ? 'var(--oh-accent)' : 'var(--oh-surface)'} stroke="var(--oh-ink-2)" strokeWidth="1.5" strokeLinejoin="round" />
              <path d="M-5.6 -11.4H5.6" stroke={reached ? 'var(--oh-surface)' : 'var(--oh-ink-3)'} strokeWidth="3" />
              <circle cx="0" cy="-25" r="4" fill={reached ? 'var(--oh-select)' : 'var(--oh-surface-2)'} stroke="var(--oh-ink-2)" strokeWidth="1.5" />
              <path d="M-12 -4H12L9 3Q0 6 -9 3Z" fill="var(--oh-ink-2)" />
            </g>
          </g>
        );
      })}
      {BUOYS.map((x, i) => (
        <g key={x}>
          <rect x={x - 14} y={H - 25} width="28" height="19" rx="9.5" fill="var(--oh-surface)" />
          <text x={x} y={H - 11} textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--oh-ink)" className="font-body">{tiers[i]}</text>
        </g>
      ))}
    </svg>
  );
}

export function TideGoalCard() {
  useSurface('tide');
  const goal = useTideGoal();
  return goal.open ? <TideCard goal={goal} /> : null;
}

export function TideCard({ goal }: { goal: TideGoalView }) {
  const today = useLocalDay();
  const [introSeen, setIntroSeen] = usePref(PREFS.tideIntro, false);
  const [intro] = useState(!introSeen);
  const [info, setInfo] = useState(false);
  const [bobbing, setBobbing] = useState(0);

  useEffect(() => {
    if (!introSeen) setIntroSeen(true);
  }, [introSeen, setIntroSeen]);
  useEffect(() => onMoment('tide', (m) => {
    setBobbing(m.tier === 3 ? 4 : m.tier);
    sounds.tide();
  }), []);
  useEffect(() => {
    if (!bobbing) return;
    const timer = setTimeout(() => setBobbing(0), 2200);
    return () => clearTimeout(timer);
  }, [bobbing]);

  const { points, next, reached, range } = goal;
  const line = reached > 0 ? t(`tide.reached.${reached as 1 | 2 | 3}`) : points === 0 && weekdayOf(today) === 0 ? t('tide.fresh') : null;
  return (
    <Card as="section" aria-label={t('tide.title')} className="flex w-full flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-xl font-semibold text-ink">{t('tide.title')}</h3>
          <p className="text-sm text-ink-2">
            {t('tide.range', { from: dateLabel(range.from, 'short'), to: dateLabel(range.to, 'short') })}
          </p>
        </div>
        <IconButton label={t('tide.info.aria')} icon={Info} aria-expanded={info} onClick={() => setInfo((v) => !v)} />
      </div>
      {intro && <p className="rounded-control bg-cove-soft px-3 py-2 text-[0.95rem] text-ink">{t('tide.intro')}</p>}
      <Beach points={points} tiers={goal.tiers} bobbing={bobbing} />
      <p className="sr-only" aria-live="polite">{next === null ? t('tide.top.aria', { points }) : t('tide.aria', { points, n: next })}</p>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1" aria-hidden="true">
        <span className="font-semibold text-ink"><Points points={points} /></span>
        {next !== null && <span className="text-sm font-semibold text-ink-2">{t('tide.next', { n: next })}</span>}
      </div>
      {line && <p className="text-[0.95rem] text-ink-2">{line}</p>}
      {info && (
        <div className="mr-fade flex flex-col gap-1.5 border-t border-line pt-3 text-[0.95rem] text-ink-2">
          <p>{t('tide.info')}</p>
          <p>{t('tide.info.more')}</p>
        </div>
      )}
    </Card>
  );
}

/** "12 on the Raft this week", with the number set large. */
function Points({ points }: { points: number }) {
  const text = t('tide.points', { points });
  return (
    <>
      <span className="font-display text-3xl font-bold tabular-nums">{points}</span>
      {text.slice(String(points).length)}
    </>
  );
}
