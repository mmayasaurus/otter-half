// The little pictures of the cards, drawn in code from theme colours. Every scene shares one stretch of water; the
// two otters on it are the couple's own.
import type { ReactNode } from 'react';
import { OtterAvatar } from '@/core/ui';
import type { SceneId, SeasonId } from '../types';
import { useEngine, useSeasonTint } from '../hooks';

const TINT: Readonly<Record<SeasonId, string>> = {
  spring: 'fill-adventure', summer: 'fill-shell', autumn: 'fill-play', winter: 'fill-cove',
};

const wave = (y: number, amp: number, step = 40): string => {
  let d = `M-20 ${y}`;
  for (let x = -20; x < 340; x += step) d += `q${step / 4} ${-amp} ${step / 2} 0t${step / 2} 0`;
  return `${d}V160H-20Z`;
};

function Water({ level = 92 }: { level?: number }) {
  return (
    <>
      <path d={wave(level, 7)} className="fill-cove" opacity=".22" />
      <path d={wave(level + 16, 6, 56)} className="fill-cove" opacity=".3" />
      <path d={wave(level + 33, 5, 48)} className="fill-cove" opacity=".42" />
    </>
  );
}

function Sun({ x = 262, y = 36 }: { x?: number; y?: number }) {
  return (
    <>
      <circle cx={x} cy={y} r="24" className="fill-shell-soft dark:fill-shell" opacity=".3" />
      <circle cx={x} cy={y} r="15" className="fill-shell-soft dark:fill-shell" opacity=".9" />
    </>
  );
}

const Cloud = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <path
    d="M0 12a8 8 0 0 1 9-8 12 12 0 0 1 22-1 9 9 0 0 1 11 9 6 6 0 0 1-5 6H6a6 6 0 0 1-6-6Z"
    transform={`translate(${x} ${y}) scale(${s})`}
    className="fill-surface"
    opacity=".8"
  />
);

/** By day a soft fill with a firm outline, by night the bright colour itself: the plain tokens are ink-dark by day. */
const GLYPH = {
  shell: { body: 'fill-shell-soft stroke-shell dark:fill-shell', rib: 'stroke-shell dark:stroke-surface' },
  accent: { body: 'fill-accent-soft stroke-accent dark:fill-accent', rib: 'stroke-accent dark:stroke-surface' },
  pearl: { body: 'fill-pearl-soft stroke-pearl dark:fill-pearl', rib: 'stroke-pearl dark:stroke-surface' },
} as const;

/** A scallop shell, 24 wide. */
export function ShellGlyph({ x = 0, y = 0, s = 1, tone = 'shell' }: { x?: number; y?: number; s?: number; tone?: keyof typeof GLYPH }) {
  const { body, rib } = GLYPH[tone];
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M8.5 21h7" className={body} strokeWidth="3" strokeLinecap="round" />
      <path d="M12 21 2.5 11.5C1.4 6 6 2 12 2s10.6 4 9.5 9.5L12 21Z" className={body} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12 19V5M11 19 6.5 7M13 19l4.5-12" className={rib} strokeWidth="1.3" fill="none" strokeLinecap="round" opacity=".7" />
    </g>
  );
}

/** Shells in heaps of five: a picture of "plenty", not a chart. */
function Tally({ n }: { n: number }) {
  const shown = Math.max(1, Math.min(15, Math.round(n)));
  const heaps = [0, 1, 2].map((h) => Math.max(0, Math.min(5, shown - h * 5))).filter((c) => c > 0);
  const spots = [[0, 26], [26, 28], [52, 26], [13, 6], [39, 7]] as const;
  const lastWidth = [0, 24, 50][heaps[heaps.length - 1]] ?? 76;
  const left = 160 - ((heaps.length - 1) * 92 + lastWidth) / 2;
  return (
    <>
      <path d="M-10 118q170-22 340 0v40H-10Z" className="fill-shell-soft dark:fill-shell" opacity=".7" />
      {heaps.map((count, h) => (
        <g key={h} transform={`translate(${left + h * 92} ${58 + (h % 2) * 5})`}>
          {spots.slice(0, count).map(([x, y], i) => (
            <ShellGlyph key={i} x={x} y={y} s={1.05} tone={(['shell', 'accent', 'pearl'] as const)[(h + i) % 3]} />
          ))}
        </g>
      ))}
    </>
  );
}

const Compass = () => (
  <>
    <Water level={104} />
    <g transform="translate(160 68)">
      <ellipse cx="0" cy="50" rx="40" ry="6" className="fill-ink" opacity=".12" />
      <circle r="45" className="fill-shell-soft stroke-shell dark:fill-shell" strokeWidth="2.5" />
      <circle r="37" className="fill-surface stroke-shell" strokeWidth="2" />
      <path d="M0-33V-27M0 27V33M-33 0H-27M27 0H33" className="stroke-ink-2" strokeWidth="3" strokeLinecap="round" />
      <path d="M-21-21l3 3M21-21l-3 3M-21 21l3-3M21 21l-3-3" className="stroke-line-strong" strokeWidth="2" strokeLinecap="round" />
      <g transform="rotate(38)">
        <path d="M0-26 8 0H-8Z" className="fill-accent" />
        <path d="M0 26 8 0H-8Z" className="fill-primary" />
      </g>
      <circle r="4.5" className="fill-shell" />
      <path d="M-7-51a7 7 0 1 1 14 0" className="stroke-shell" strokeWidth="4" fill="none" />
    </g>
  </>
);

const Crate = () => (
  <>
    <Water level={100} />
    <g transform="translate(160 78) rotate(-4)">
      <path d="M-46-22 0-36 46-22 0-8Z" className="fill-play-soft stroke-play" strokeWidth="3" strokeLinejoin="round" transform="translate(8 -16) rotate(9)" />
      <rect x="-44" y="-20" width="88" height="56" rx="5" className="fill-play-soft stroke-play" strokeWidth="3" />
      <path d="M-44-1h88M-44 17h88" className="stroke-play" strokeWidth="2" opacity=".55" />
      <path d="M-32-20v56M32-20v56" className="stroke-play" strokeWidth="7" opacity=".45" />
      <path d="M0 27c-9-6-13-11-13-16a7 7 0 0 1 13-3 7 7 0 0 1 13 3c0 5-4 10-13 16Z" className="fill-accent" />
    </g>
    <path d="M104 36l4 9 9 3-9 4-4 9-4-9-9-4 9-3Z" className="fill-shell" />
    <path d="M222 22l3 7 7 2-7 3-3 7-3-7-7-3 7-2Z" className="fill-shell" opacity=".8" />
  </>
);

const Lantern = () => (
  <>
    <Water level={106} />
    {[{ x: 86, y: 20, s: 0.7 }, { x: 160, y: 10, s: 1 }, { x: 236, y: 26, s: 0.62 }].map(({ x, y, s }) => (
      <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
        <circle cx="0" cy="46" r="46" className="fill-shell" opacity=".16" />
        <path d="M0-12V8" className="stroke-ink-2" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M-15 10h30l4 8h-38Z" className="fill-accent" />
        <path d="M-19 18h38q9 30 0 54h-38q-9-24 0-54Z" className="fill-shell-soft stroke-shell" strokeWidth="2.5" />
        <path d="M-8 18q-5 27 0 54M8 18q5 27 0 54" className="stroke-shell" strokeWidth="1.5" fill="none" opacity=".6" />
        <path d="M0 58c-7-4-8-11 0-20 8 9 7 16 0 20Z" className="fill-play" />
        <path d="M-15 72h30l-3 7h-24Z" className="fill-accent" />
      </g>
    ))}
  </>
);

const Calendar = () => (
  <>
    <Water level={104} />
    <g transform="translate(160 70) rotate(3)">
      <rect x="-48" y="-44" width="96" height="88" rx="10" className="fill-surface stroke-line-strong" strokeWidth="2.5" />
      <path d="M-48-22v-12a10 10 0 0 1 10-10h76a10 10 0 0 1 10 10v12Z" className="fill-together" />
      <path d="M-24-52v14M24-52v14" className="stroke-ink-2" strokeWidth="5" strokeLinecap="round" />
      {[0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((c) => (
        <circle key={`${r}${c}`} cx={-30 + c * 20} cy={-6 + r * 18} r="4.5" className="fill-line-strong" opacity=".45" />
      )))}
      <path d="M10 24c-9-6-12-10-12-15a6.5 6.5 0 0 1 12-3 6.5 6.5 0 0 1 12 3c0 5-3 9-12 15Z" className="fill-together" />
    </g>
  </>
);

export const BottleShape = () => (
  <>
    <path d="M-52-15H22q10 0 14-6h18v42H36q-4-6-14-6H-52a12 12 0 0 1-12-12v-6a12 12 0 0 1 12-12Z" transform="translate(0 0)" className="fill-cove-soft stroke-cove" strokeWidth="3" strokeLinejoin="round" />
    <rect x="54" y="-9" width="14" height="18" rx="3" className="fill-play" />
    <path d="M-44-7q8-4 16 0t16 0 16 0 16 0v14q-8 4-16 0t-16 0-16 0-16 0Z" className="fill-shell-soft stroke-shell" strokeWidth="2" strokeLinejoin="round" />
    <path d="M-14-9v18" className="stroke-accent" strokeWidth="4" />
    <path d="M-50-9H14" className="stroke-surface" strokeWidth="3" strokeLinecap="round" opacity=".7" />
  </>
);

const Bottle = () => (
  <>
    <Sun x={64} y={34} />
    <Cloud x={214} y={24} />
    <path d={wave(88, 7)} className="fill-cove" opacity=".22" />
    <g transform="translate(160 86) rotate(-13)">
      <BottleShape />
    </g>
    <path d={wave(104, 6, 56)} className="fill-cove" opacity=".34" />
    <path d={wave(122, 5, 48)} className="fill-cove" opacity=".42" />
  </>
);

const Sprout = () => (
  <>
    <Sun />
    <path d="M-10 118q170-30 340 0v40H-10Z" className="fill-adventure" opacity=".28" />
    <ellipse cx="160" cy="108" rx="34" ry="9" className="fill-play" opacity=".5" />
    <path d="M160 108Q157 80 161 56" className="stroke-adventure" strokeWidth="5" fill="none" strokeLinecap="round" />
    <path d="M161 62q-4-28-40-28 2 30 40 28Z" className="fill-adventure" />
    <path d="M160 78q4-26 38-24-2 27-38 24Z" className="fill-adventure" opacity=".8" />
    <path d="M160 61Q143 48 128 39M161 77q17-13 30-19" className="stroke-surface" strokeWidth="1.5" fill="none" opacity=".6" />
  </>
);

const RippleRings = () => (
  <>
    <Sun x={56} y={34} />
    <Cloud x={226} y={18} s={0.9} />
    <Water level={90} />
    {[26, 52, 84, 122].map((r, i) => (
      <ellipse key={r} cx="160" cy="112" rx={r} ry={r * 0.2} fill="none" className="stroke-surface" strokeWidth={3 - i * 0.5} opacity={0.9 - i * 0.18} />
    ))}
  </>
);

const Calm = () => (
  <>
    <Sun />
    <Cloud x={48} y={22} />
    <Cloud x={138} y={12} s={0.7} />
    <Water level={96} />
  </>
);

const BACKDROP: Readonly<Record<SceneId, (p: { n: number }) => ReactNode>> = {
  ripple: RippleRings, calm: Calm, tally: Tally, compass: Compass, crate: Crate, lantern: Lantern, calendar: Calendar,
  bottle: Bottle, sprout: Sprout,
};

/** Both otters afloat; one alone on a Raft of one. */
function Afloat({ mood, size }: { mood: 'happy' | 'calm' | 'love' | 'sleepy'; size: number }) {
  const otters = useEngine().useOtters();
  return (
    <div className="absolute inset-x-0 bottom-3 flex items-end justify-center" style={{ gap: mood === 'calm' ? 0 : size * 0.5 }}>
      {otters.map((o, i) => (
        <span key={o.id} style={mood === 'calm' ? { rotate: i === 0 ? '-9deg' : '9deg' } : undefined}>
          <OtterAvatar look={o.look} size={size} mood={mood} />
        </span>
      ))}
    </div>
  );
}

export function Scene({ scene, n = 5, compact = false }: { scene: SceneId; n?: number; compact?: boolean }) {
  const season = useSeasonTint();
  const Backdrop = BACKDROP[scene];
  const otters = scene === 'ripple' ? 'happy' : scene === 'calm' ? 'calm' : null;
  return (
    <div className={`relative w-full overflow-hidden ${compact ? 'h-[96px]' : 'h-[144px]'}`} aria-hidden="true">
      <svg viewBox="0 0 320 144" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
        <rect width="320" height="144" className="fill-cove-soft" />
        <Backdrop n={n} />
        {season && <rect width="320" height="144" className={TINT[season]} opacity=".12" />}
      </svg>
      {otters && <Afloat mood={otters} size={compact ? 52 : 76} />}
    </div>
  );
}

/** A pennant with a number, held between the two otters. */
export function PennantScene({ n }: { n: number }) {
  const otters = useEngine().useOtters();
  const season = useSeasonTint();
  return (
    <div className="relative h-[160px] w-full overflow-hidden" aria-hidden="true">
      <svg viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
        <rect width="320" height="160" className="fill-pearl-soft" />
        <Sun x={42} y={34} />
        <Water level={112} />
        <path d="M58 40Q160 74 262 40" className="stroke-ink-2" strokeWidth="2.5" fill="none" />
        {[[84, 47, 'fill-accent'], [112, 53, 'fill-shell'], [208, 53, 'fill-cove'], [236, 47, 'fill-adventure']].map(([x, y, c]) => (
          <path key={x} d={`M${Number(x) - 9} ${y}h18l-9 20Z`} className={String(c)} />
        ))}
        <path d="M134 56q26 5 52 0v52l-26-13-26 13Z" className="fill-together" />
        {season && <rect width="320" height="160" className={TINT[season]} opacity=".12" />}
        <text x="160" y="86" textAnchor="middle" className="fill-together-ink font-display font-semibold" fontSize={n > 99 ? 20 : 26}>{n}</text>
      </svg>
      <div className="absolute inset-x-0 bottom-2 flex justify-center" style={{ gap: 96 }}>
        {otters.map((o) => <OtterAvatar key={o.id} look={o.look} size={78} mood="love" />)}
      </div>
    </div>
  );
}
