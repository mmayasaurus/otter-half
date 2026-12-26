// A strip of sky and water above the page: the weather of the scene. Changing it cross-fades (spec 8).
import { useId } from 'react';
import type { JSX } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Air } from '../types';

interface Wash { top: string; bottom: string; far: string; near: string }

const WASH: Record<Air, Wash> = {
  day: { top: '#9ed8ea', bottom: '#eaf6ea', far: '#5fb3c6', near: '#3d93aa' },
  dusk: { top: '#d58a8f', bottom: '#fbd3a4', far: '#8d6f93', near: '#64517c' },
  night: { top: '#17254a', bottom: '#35508a', far: '#22406f', near: '#152c54' },
  storm: { top: '#4b5a6b', bottom: '#8594a1', far: '#4a6474', near: '#33495a' },
  indoors: { top: '#e9b77d', bottom: '#f9e2bd', far: '#c68c5c', near: '#a56c46' },
  dream: { top: '#a08fd2', bottom: '#f2c7dc', far: '#8d85c9', near: '#6c66ae' },
};

const SPOTS: readonly [number, number, number][] = [[22, 18, 0], [60, 34, 1], [96, 12, 2], [148, 26, 0], [190, 14, 1], [232, 32, 2], [286, 12, 0], [322, 28, 1], [346, 14, 2]];

function Detail({ air }: { air: Air }): JSX.Element {
  switch (air) {
    case 'day': return (
      <><circle cx="306" cy="22" r="11" fill="#ffe08a" />
        <g className="pt-drift" fill="#fff" opacity=".85"><path d="M60 26c3-7 13-7 16 0 7-3 12 3 9 8H50c-3-5 3-10 10-8z" /><path d="M196 18c2-5 9-5 11 0 5-2 9 2 7 6h-26c-2-4 2-8 8-6z" /></g></>
    );
    case 'dusk': return (
      <><circle cx="76" cy="42" r="16" fill="#fff0c2" opacity=".9" /><g stroke="#64517c" strokeWidth="2" fill="none" strokeLinecap="round" className="pt-drift"><path d="M214 22c4-5 8-5 10 0 3-5 7-5 10 0M250 32c3-4 6-4 8 0 2-4 5-4 8 0" /></g></>
    );
    case 'night': return (
      <><path d="M308 12a13 13 0 1 0 12 20 15 15 0 0 1-12-20z" fill="#f7e7b4" />
        {SPOTS.map(([x, y, late]) => <circle key={x} cx={x > 280 ? x - 60 : x} cy={y} r={late === 1 ? 1.8 : 1.3} fill="#f7e7b4" className={`pt-twinkle pt-late-${late}`} />)}</>
    );
    case 'storm': return (
      <><path d="M30 10c8-12 30-12 36 0 14-5 24 6 18 14H16c-6-8 2-18 14-14zM220 4c8-10 30-10 36 2 14-5 22 7 16 14h-66c-6-8 2-18 14-16z" fill="#36424f" />
        <g stroke="#cfdce6" strokeWidth="1.8" strokeLinecap="round">{SPOTS.map(([x, y, late]) => <path key={x} d={`M${x} ${y + 8}l-4 12`} className={`pt-rain pt-late-${late}`} />)}</g></>
    );
    case 'indoors': return (
      <><path d="M250 0v14" stroke="#a56c46" strokeWidth="2.4" /><path d="M234 28c0-9 7-15 16-15s16 6 16 15z" fill="#c4473d" /><ellipse cx="250" cy="29" rx="7" ry="2.6" fill="#fff3c4" />
        <g stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" opacity=".75" className="pt-steam"><path d="M92 44c-6-8 6-12 0-21M108 44c-6-8 6-12 0-20" /></g>
        <path d="M82 46h36c0 8-6 12-18 12s-18-4-18-12z" fill="#fdf3e3" /></>
    );
    case 'dream': return (
      <><g fill="#fff" opacity=".8">{SPOTS.map(([x, y, late]) => <circle key={x} cx={x} cy={y + 8} r={2 + late} className={`pt-dust pt-late-${late}`} />)}</g>
        <path d="M170 40c14-22 42-22 52 0" stroke="#fff" strokeWidth="3" fill="none" opacity=".5" /></>
    );
  }
}

export function AirBand({ air }: { air: Air }): JSX.Element {
  const id = `air-${useId().replace(/[^\w-]/g, '')}`;
  const w = WASH[air];
  return (
    <div aria-hidden="true" data-air={air} className="relative h-[72px] overflow-hidden rounded-card shadow-card dark:brightness-[.82]">
      <AnimatePresence initial={false}>
        <motion.svg key={air} viewBox="0 0 360 72" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }}>
          <defs><linearGradient id={`${id}-${air}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={w.top} /><stop offset="1" stopColor={w.bottom} /></linearGradient></defs>
          <rect width="360" height="72" fill={`url(#${id}-${air})`} />
          <Detail air={air} />
          <path className="pt-swell" d="M-30 56c22-7 45 5 68 0s45 5 68 0 45 5 68 0 45 5 68 0 45 5 68 0 45 5 68 0v24H-30z" fill={w.far} />
          <path className="pt-swell pt-swell-near" d="M-30 63c20-5 40 4 60 0s40 4 60 0 40 4 60 0 40 4 60 0 40 4 60 0 40 4 60 0 40 3 60 0v14H-30z" fill={w.near} />
        </motion.svg>
      </AnimatePresence>
    </div>
  );
}
