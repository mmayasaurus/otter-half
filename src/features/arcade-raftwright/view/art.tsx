// Small code-drawn pictures: rafts for the fleet, the lobby strip and one sketch per how-to step.
import { useId } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { OtterAvatar } from '@/core/ui';
import type { Member } from '@/core/sdk';
import { SEA_TOKENS, ShapeIcon, tokenSet, useCalmEffects } from '@/kits/arcade-board-kit';
import type { HowToStep } from '@/kits/arcade-kit';
import { unpackBoard } from '../logic/deck';
import { HOW_TO } from '../content';
import { bundle } from '../logic/bundles';
import { SECTIONS_PER_RAFT, raftLook } from '../logic/fleet';

const WOOD = [
  { base: '#D9A441', dark: '#8A5D18' },
  { base: '#B5623A', dark: '#6F3218' },
  { base: '#C9B48A', dark: '#85703F' },
  { base: '#8A9A4B', dark: '#4F5D24' },
] as const;
const ROPE = '#FFF1D2';
const SECTION_W = 26;

/**
 * Raft `k`: five plank sections, a mast and a pennant. With fewer than five sections the rest are outlines and
 * the mast is still to come. The four hull styles differ in wood, plank direction and lashing.
 */
export function RaftArt({ k, sections = SECTIONS_PER_RAFT, label, className }: { k: number; sections?: number; label?: string; className?: string }) {
  const { hull, pennant } = raftLook(k);
  const wood = WOOD[hull]!;
  const flag = SEA_TOKENS[tokenSet(6)[pennant]!];
  const done = sections >= SECTIONS_PER_RAFT;
  const upright = hull === 1 || hull === 3;
  return (
    <svg
      viewBox="0 0 160 112" className={className} focusable="false"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <ellipse cx="80" cy="97" rx="74" ry="9" fill="var(--color-cove)" opacity="0.28" />
      {done && (
        <g>
          <path d="M80 70 V14" stroke={wood.dark} strokeWidth="4.5" strokeLinecap="round" />
          {hull % 2 === 0
            ? <path d="M83 26 C108 32 110 52 104 64 L83 64 Z" fill="#FFF8EC" stroke="#B9A98B" strokeWidth="2" strokeLinejoin="round" />
            : <path d="M58 30 H102 L98 62 H62 Z" fill="#FFF8EC" stroke="#B9A98B" strokeWidth="2" strokeLinejoin="round" />}
          <path d="M80 12 L104 18 L80 25 Z" fill={flag.fill} stroke={flag.shade} strokeWidth="1.5" strokeLinejoin="round" />
          <g transform="translate(83.5 14.6) scale(0.075)"><path d={flag.glyphPath} fill={flag.ink} /></g>
        </g>
      )}
      {Array.from({ length: SECTIONS_PER_RAFT }, (_, i) => {
        const x = 80 - (SECTIONS_PER_RAFT * SECTION_W) / 2 + i * SECTION_W;
        if (i >= sections) {
          return <rect key={i} x={x + 1.5} y="71.5" width={SECTION_W - 3} height="21" rx="4" fill="none" stroke="var(--color-line-strong)" strokeWidth="1.8" strokeDasharray="4 3.5" />;
        }
        return (
          <g key={i}>
            {[0, 1, 2].map((n) => (upright
              ? <rect key={n} x={x + 0.8 + n * 8.2} y="70" width="7.8" height="24" rx="3" fill={wood.base} stroke={wood.dark} strokeWidth="1.4" />
              : <rect key={n} x={x + 0.8} y={70 + n * 8} width={SECTION_W - 1.6} height="7.8" rx="3" fill={wood.base} stroke={wood.dark} strokeWidth="1.4" />))}
            {hull < 2
              ? <path d={upright ? `M${x + 1} 76 H${x + 25} M${x + 1} 88 H${x + 25}` : `M${x + 13} 69 V95`} stroke={ROPE} strokeWidth="2.6" strokeLinecap="round" />
              : <path d={`M${x + 5} 73 L${x + 21} 91 M${x + 21} 73 L${x + 5} 91`} stroke={ROPE} strokeWidth="2.2" strokeLinecap="round" />}
          </g>
        );
      })}
    </svg>
  );
}

// ---------------------------------------------------------------- the deck, drawn small

type Grid = readonly string[];
const TONE: Record<string, [string, string]> = {
  h: ['#D9A441', '#9E6F1C'], r: ['#B5623A', '#7A3A1E'], p: ['#E9D2A6', '#B99A63'], d: ['#A9A39A', '#6F6A62'], m: ['#8A9A4B', '#56652A'],
  t: ['#4A3F3A', '#2A2320'], w: ['#F4EEE6', '#B3A6C4'],
};

/** Letters are planks, '.' is empty, '*' is a cell to look at. */
function MiniDeck({ grid, cell = 13, children }: { grid: Grid; cell?: number; children?: ReactNode }) {
  const cols = grid[0]!.length;
  const w = cols * cell;
  const h = grid.length * cell;
  return (
    <svg width={w + 10} height={h + 10} viewBox={`-5 -5 ${w + 10} ${h + 10}`} aria-hidden="true" focusable="false" className="max-w-full overflow-visible">
      <rect x="-4" y="-4" width={w + 8} height={h + 8} rx="6" fill="#A9763A" />
      <rect x="0" y="0" width={w} height={h} rx="2" fill="#EFE0BE" />
      {grid.flatMap((row, r) => [...row].map((ch, c) => {
        const tone = TONE[ch];
        if (!tone && ch !== '*') return null;
        return (
          <rect
            key={`${c},${r}`} x={c * cell + 0.8} y={r * cell + 0.8} width={cell - 1.6} height={cell - 1.6} rx="2.5"
            fill={tone ? tone[0] : 'rgba(217,164,65,0.35)'} stroke={tone ? tone[1] : '#9E6F1C'} strokeWidth="1.2" strokeDasharray={tone ? undefined : '3 2'}
          />
        );
      }))}
      {children}
    </svg>
  );
}

/** Board values 1 to 7 as letters of TONE, in the order of TONES. */
const LETTERS = '.phrdmtw';

/** A finished Shared Deck as a keepsake: what the two of you built, with both otters admiring it. */
export function LaunchedDeckPicture({ board, me, partner }: { board: string; me: Member; partner: Member }) {
  const calm = useCalmEffects();
  const cells = unpackBoard(board);
  const grid = Array.from({ length: 9 }, (_, r) => Array.from(cells.slice(r * 7, r * 7 + 7), (v) => LETTERS[v] ?? '.').join(''));
  return (
    <div className="flex items-end justify-center gap-3" aria-hidden="true">
      <OtterAvatar look={me.otter} size={68} mood="happy" animated={!calm} />
      <motion.div initial={calm ? false : { y: -14, rotate: -2 }} animate={{ y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 160, damping: 9 }}>
        <MiniDeck grid={grid} cell={14} />
      </motion.div>
      <OtterAvatar look={partner.otter} size={68} mood="happy" animated={!calm} />
    </div>
  );
}

const Frame = ({ children }: { children: ReactNode }) => (
  <div className="flex items-center justify-center gap-4 rounded-card bg-surface-2 p-3">{children}</div>
);
const Icon = ({ code, cell = 11 }: { code: number; cell?: number }) => <ShapeIcon shape={bundle(code).shape} tone={bundle(code).tone} cell={cell} label="" />;

/** One sketch for each how-to step, in order. */
const HOW_TO_ART: readonly ReactNode[] = [
  <Frame key="lay">
    <MiniDeck grid={['.......', '..***..', 'pp...rr', 'pp..rr.']}>
      <g transform="translate(44 20)">
        <path d="M3 34 C-4 24 -2 18 3 18 C7 18 7 24 8 26 C14 24 20 27 19 34 C18 44 6 45 3 34 Z" fill="var(--color-surface)" stroke="var(--color-ink)" strokeWidth="1.8" />
      </g>
    </MiniDeck>
    <Icon code={4} cell={14} />
  </Frame>,
  <Frame key="lines">
    <MiniDeck grid={['.......', '.......', 'hhhrrdd', '..p....']}>
      <path d="M-1 32.5 H98" stroke="#FFC93C" strokeWidth="2.4" strokeLinecap="round" /><path d="M95 28 L101 32.5 L95 37" fill="none" stroke="#C0392B" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </MiniDeck>
    <MiniDeck cell={9} grid={['..d....', '..d....', '..d....', '..d....', '..m....', '..m....', '..m....', '..h....', '..h....']}>
      <path d="M22.5 82 V-1" stroke="#FFC93C" strokeWidth="2.2" strokeLinecap="round" /><path d="M18 3 L22.5 -3 L27 3" fill="none" stroke="#C0392B" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </MiniDeck>
  </Frame>,
  <Frame key="lash">
    <MiniDeck cell={10} grid={['.d.....', '.d.....', 'h**hhrr', '.**....', '.m.....', '.m.....']}>
      <path d="M2 25 H68 M15 2 V58" stroke="#7A4F16" strokeWidth="4.5" strokeLinecap="round" /><path d="M2 25 H68 M15 2 V58" stroke={ROPE} strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="15" cy="25" r="5" fill={ROPE} stroke="#7A4F16" strokeWidth="2" />
    </MiniDeck>
    <RaftArt k={0} sections={1} className="w-32" />
  </Frame>,
  <Frame key="chain">
    {[1, 2, 3].map((n) => (
      <span key={n} className="flex items-center gap-1 rounded-pill bg-surface px-3 py-1.5 font-display nums" style={{ fontSize: 14 + n * 3 }}>+{53 + n * 20}<span className="text-sm text-ink-2">×{n}</span></span>
    ))}
  </Frame>,
  <Frame key="pile">
    {[12, 11, 22, 4, 1].map((code) => <Icon key={code} code={code} />)}
  </Frame>,
  <Frame key="shared">
    <Icon code={6} /><Icon code={10} />
    <span className="flex size-12 items-center justify-center rounded-pill border-4 border-play bg-surface text-2xl">🐾</span>
    <Icon code={12} /><Icon code={3} />
  </Frame>,
];

export const HOW_TO_STEPS: HowToStep[] = HOW_TO.map((step, i) => ({ ...step, art: HOW_TO_ART[i] }));

// ---------------------------------------------------------------- the lobby strip

/** A half-built deck on the water with both otters beside it. */
export function HeroStrip({ me, partner }: { me: Member | null; partner: Member | null }) {
  const calm = useCalmEffects();
  const id = useId();
  const bob = (delay: number) => (calm ? {} : {
    animate: { y: [0, -4, 0] }, transition: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' as const, delay },
  });
  return (
    <div className="relative h-40 overflow-hidden rounded-card border-2 border-line" aria-hidden="true">
      <svg viewBox="0 0 360 160" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
        <defs>
          <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFE3B0" /><stop offset="1" stopColor="#F7C7A0" /></linearGradient>
          <linearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4FA8B0" /><stop offset="1" stopColor="#1E6E78" /></linearGradient>
        </defs>
        <rect width="360" height="160" fill={`url(#${id}s)`} />
        <circle cx="292" cy="38" r="18" fill="#FFF4D8" />
        <path d="M0 62 Q30 55 60 62 T120 62 T180 62 T240 62 T300 62 T360 62 V160 H0 Z" fill={`url(#${id}w)`} />
        <path d="M20 84 h22 M306 92 h26 M58 142 h20 M270 146 h30 M330 120 h16" stroke="#fff" strokeOpacity="0.45" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <motion.div className="absolute left-1/2 top-5 -ml-[74px]" {...bob(0)}>
        <MiniDeck cell={19} grid={['.......', '...p...', 'hh.p.rr', 'hhhp.rr', 'dddp.mm', 'dddppmm']}>
          <path d="M66.5 20 V-16" stroke="#7A4F16" strokeWidth="4" strokeLinecap="round" />
          <path d="M66.5 -16 L88 -10 L66.5 -4 Z" fill="#E94554" stroke="#A50A2A" strokeWidth="1.5" strokeLinejoin="round" />
        </MiniDeck>
      </motion.div>
      <motion.div className="absolute bottom-3 left-[6%]" {...bob(0.7)}><OtterAvatar look={me?.otter} size={76} mood="happy" animated={!calm} /></motion.div>
      {partner && <motion.div className="absolute bottom-3 right-[6%]" {...bob(1.4)}><OtterAvatar look={partner.otter} size={76} mood="happy" animated={!calm} /></motion.div>}
    </div>
  );
}
