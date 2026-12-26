// How to play: seven steps, each with a small picture. Numbers and premium names come from the kit.
import type { ReactNode } from 'react';
import type { HowToStep } from '@/kits/word-play-kit';
import { PREMIUM_INFO, RAFT_RULES } from '@/kits/word-tiles-kit';
import type { Premium } from '@/kits/word-tiles-kit';
import { Glyph } from '../components/Board';

const Tile = ({ x, y, ch, fresh }: { x: number; y: number; ch?: string; fresh?: boolean }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect width="20" height="20" rx="6" strokeWidth="1.5" className={fresh ? 'fill-surface stroke-primary' : 'fill-shell-soft stroke-line-strong'} />
    {ch && <text x="10" y="14.5" textAnchor="middle" fontSize="12" fontWeight="700" className="fill-ink font-display">{ch}</text>}
  </g>
);
const word = (text: string, x: number, y: number, fresh = false) => [...text].map((ch, i) => <Tile key={`${ch}${i}`} x={x + i * 21} y={y} ch={ch} fresh={fresh} />);
const Art = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 200 72" width="200" height="72" aria-hidden="true">
    <rect width="200" height="72" rx="14" className="fill-surface-2" />
    {children}
  </svg>
);
const ring = <circle cx="100" cy="36" r="17" fill="none" strokeWidth="3" className="stroke-ink-3" />;
const wave = (y: number) => <path key={y} d={`M14 ${y}q7-9 14 0t14 0 14 0`} fill="none" strokeWidth="3.5" strokeLinecap="round" className="stroke-primary" />;
const arrow = (x: number) => <path key={x} d={`M${x} 24l22 22m0-14v14h-14`} fill="none" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className="stroke-accent" />;

export function howToSteps(partner: string | null): HowToStep[] {
  const bonus = RAFT_RULES.fullRackBonus;
  return [
    {
      text: 'Lay a word with tiles from your rack. The first one crosses the mooring in the middle.',
      art: <Art>{ring}{word('TIDE', 69, 26, true)}</Art>,
    },
    {
      text: 'Every new word touches the raft, and everything that touches has to spell a word, across and down.',
      art: <Art>{word('TIDE', 58, 15)}<Tile x={142} y={15} ch="S" fresh /><Tile x={142} y={36} ch="O" fresh /></Art>,
    },
    {
      text: 'Waves lift one letter: one wave doubles it, three triple it. Arrows carry the whole word: one arrow doubles it, two triple it. Each works once.',
      art: <Art>{wave(37)}<g transform="translate(50 0)">{[26, 37, 48].map(wave)}</g>{arrow(118)}<g>{arrow(154)}{arrow(168)}</g></Art>,
    },
    {
      text: `Use all seven tiles in one turn for a Full Haul: ${bonus} extra.`,
      art: <Art>{word('SEVENTH', 27, 14, true)}<text x="100" y="58" textAnchor="middle" fontSize="15" fontWeight="700" className="fill-primary font-display">+{bonus}</text></Art>,
    },
    {
      text: 'Stuck? Swap tiles or pass. There is no clock, ever.',
      art: <Art><Tile x={50} y={26} ch="Q" /><Tile x={130} y={26} fresh /><path d="M80 30q20-14 40 0m-7-5 7 5-8 4M120 44q-20 14-40 0m7 5-7-5 8-4" fill="none" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="stroke-ink-2" /></Art>,
    },
    {
      text: `Not in our dictionary? Ask ${partner ?? 'your partner'} to vouch. If they say it's a word, it's a word on this Raft for good.`,
      art: <Art>{word('KELPY', 18, 26)}<path d="M138 22h42a8 8 0 0 1 8 8v10a8 8 0 0 1-8 8h-30l-10 9v-9h-2a8 8 0 0 1-8-8V30a8 8 0 0 1 8-8z" className="fill-primary-soft" /><path d="m150 35 6 6 11-12" fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="stroke-primary" /></Art>,
    },
    {
      text: 'When the bag is empty and someone runs out of tiles, the game ends, with the same number of turns for you both. Tiles left on a rack cost their value.',
      art: <Art><rect x="24" y="24" width="68" height="26" rx="8" className="fill-surface" /><rect x="108" y="24" width="68" height="26" rx="8" className="fill-surface" /><Tile x={113} y={27} ch="U" /><text x="152" y="42" textAnchor="middle" fontSize="13" fontWeight="700" className="fill-ink-2 font-display">−{RAFT_RULES.values.u}</text></Art>,
    },
  ];
}

const ORDER: readonly Premium[] = ['ripple', 'swell', 'current', 'surge', 'mooring'];
export function PremiumLegend() {
  return (
    <ul className="flex flex-col gap-2 border-t border-line pt-5">
      {ORDER.map((premium) => (
        <li key={premium} className="flex items-center gap-3">
          <span className="rt-cell grid flex-none cursor-default rounded-lg" data-premium={premium} style={{ '--cell': '34px' } as React.CSSProperties}><Glyph premium={premium} /></span>
          <b className="text-ink">{PREMIUM_INFO[premium].name}</b>
          <span className="text-ink-2">{PREMIUM_INFO[premium].effect}</span>
        </li>
      ))}
    </ul>
  );
}
