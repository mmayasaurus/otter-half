// A Together Days milestone (spec 4.11, 6.2, 8): the number in pearls, two otters at dusk, one line, one button.
import { useEffect } from 'react';
import { useSession } from '@/core/sdk';
import { Button, OtterAvatar, Sheet } from '@/core/ui';
import { RHYTHM } from '../config';
import { t } from '../strings';
import { PearlNumber } from './art';
import { sounds } from './sound';

type Fixed = (typeof RHYTHM.milestones.fixed)[number];

export function milestoneCopy(n: number): { title: string; body: string } {
  if ((RHYTHM.milestones.fixed as readonly number[]).includes(n)) {
    const key = n as Fixed;
    return { title: t(`milestone.${key}.title`), body: t(`milestone.${key}.body`) };
  }
  const years = Math.round(n / RHYTHM.milestones.every);
  return { title: t('milestone.years.title', { years }), body: t('milestone.years.body', { n }) };
}

const LANTERNS = [
  { left: 9, t: 9, d: 0, x: 10, s: 20 }, { left: 24, t: 11, d: 2.2, x: -8, s: 14 }, { left: 43, t: 10, d: 4.1, x: 12, s: 17 },
  { left: 63, t: 9.5, d: 1.1, x: -12, s: 15 }, { left: 79, t: 10.5, d: 3, x: 6, s: 21 }, { left: 91, t: 12, d: 5, x: -6, s: 13 },
];

export function MilestoneSheet({ n, onClose }: { n: number | null; onClose(): void }) {
  const open = n !== null;
  useEffect(() => {
    if (open) sounds.milestone();
  }, [open]);
  return (
    <Sheet
      open={open} onClose={onClose} size="full" padded={false} label={n === null ? '' : milestoneCopy(n).title}
      footer={<Button block size="lg" onClick={onClose}>{t('btn.lovely')}</Button>}
    >
      {n !== null && <Scene n={n} />}
    </Sheet>
  );
}

function Scene({ n }: { n: number }) {
  const { me, partner } = useSession();
  const { title, body } = milestoneCopy(n);
  return (
    <div className="flex min-h-full flex-col">
      <div className="relative h-[clamp(168px,32dvh,304px)] shrink-0 overflow-hidden" aria-hidden="true">
        <svg viewBox="0 0 390 304" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
          <defs>
            <linearGradient id="mr-dusk" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--oh-pearl-soft)" />
              <stop offset="0.6" stopColor="var(--oh-accent-soft)" />
              <stop offset="1" stopColor="var(--oh-shell-soft)" />
            </linearGradient>
          </defs>
          <rect width="390" height="304" fill="url(#mr-dusk)" />
          <circle cx="195" cy="206" r="62" fill="var(--oh-select)" opacity="0.8" />
          <path d="M0 210Q48 200 97 210T195 210T293 210T390 210V304H0Z" fill="var(--oh-cove)" opacity="0.5" />
          <path d="M0 238Q40 228 80 238T160 238T240 238T320 238T400 238V304H0Z" fill="var(--oh-cove)" opacity="0.75" />
        </svg>
        {LANTERNS.map((l) => (
          <span key={l.left} className="mr-lantern absolute bottom-20" style={{ left: `${l.left}%`, '--t': `${l.t}s`, '--d': `${l.d}s`, '--x': `${l.x}px` } as React.CSSProperties}>
            <svg width={l.s} height={l.s * 1.3} viewBox="0 0 20 26">
              <path d="M4 4H16L18 18Q10 23 2 18Z" fill="var(--oh-select)" stroke="var(--oh-shell)" strokeWidth="1.2" strokeLinejoin="round" />
              <ellipse cx="10" cy="15" rx="3" ry="4" fill="var(--color-white)" opacity="0.8" />
            </svg>
          </span>
        ))}
        <div className="absolute inset-x-0 bottom-[36px] flex justify-center">
          <div className="relative flex items-end">
            <OtterAvatar look={me?.otter} size={104} mood="happy" />
            <span className="-ml-6"><OtterAvatar look={partner?.otter} size={104} mood="love" /></span>
          </div>
        </div>
        <svg viewBox="0 0 220 44" className="absolute inset-x-0 bottom-[12px] mx-auto w-[240px]">
          <path d="M8 10H212L204 27H16Z" fill="var(--oh-shell)" /><path d="M8 10H212L210 15H10Z" fill="var(--oh-select)" opacity="0.7" />
          <path d="M58 10L54 27M110 10V27M162 10L166 27" stroke="var(--oh-ink)" strokeOpacity="0.35" strokeWidth="2" />
        </svg>
        <svg viewBox="0 0 390 28" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[28px] w-full">
          <path d="M0 8Q24 0 49 8T98 8T147 8T196 8T245 8T294 8T343 8T392 8V28H0Z" fill="var(--oh-cove)" />
        </svg>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-[clamp(0.75rem,2.2dvh,1.25rem)] px-6 py-4 text-center">
        <PearlNumber value={n} className="h-[clamp(64px,12dvh,96px)] max-w-full shrink-0" />
        <h2 className="font-display text-[1.7rem] font-semibold leading-tight text-ink">{title}</h2>
        <p className="max-w-[19rem] text-[1.05rem] text-ink-2">{body}</p>
      </div>
    </div>
  );
}
