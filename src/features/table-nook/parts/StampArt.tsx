// One harbour postmark: an outline, a small picture and the port's name, all in one ink (spec 6.1).
import type { StampArt as Art, StampInk, StampShape } from '../content/stamps';
import { MOTIFS, PLAIN_MOTIF } from '../content/motifs';

const INK: Record<StampInk, string> = { primary: 'text-primary', accent: 'text-accent', shell: 'text-shell', pearl: 'text-pearl', 'ink-2': 'text-ink-2' };

const scallop = (n: number, r: number): string => {
  const at = (i: number): string => `${(60 + r * Math.sin((2 * Math.PI * i) / n)).toFixed(1)} ${(60 - r * Math.cos((2 * Math.PI * i) / n)).toFixed(1)}`;
  const bump = ((Math.PI * r) / n) * 1.04;
  return `M${at(0)}${Array.from({ length: n }, (_, i) => `A${bump.toFixed(1)} ${bump.toFixed(1)} 0 0 1 ${at(i + 1)}`).join('')}Z`;
};

/** Outer edge, and where the lines of text may sit. */
const SHAPES: Record<StampShape, string> = {
  round: 'M60 5a55 55 0 1 0 .01 0Z',
  scallop: scallop(14, 50),
  shield: 'M12 14c16 2 32-1 48-8 16 7 32 10 48 8v48c0 28-22 44-48 53C34 106 12 90 12 62Z',
  hex: 'M33 11h54l28 49-28 49H33L5 60Z',
  oval: 'M60 14c32 0 55 19 55 46s-23 46-55 46S5 87 5 60s23-46 55-46Z',
  ticket: 'M8 20h104v30a10 10 0 0 0 0 20v30H8V70a10 10 0 0 0 0-20Z',
};

/** Two short lines at most, broken where they come out most even. */
export function portLines(port: string): string[] {
  const words = port.split(' ');
  if (words.length < 2) return [port];
  let best = 1;
  const longest = (i: number): number => Math.max(words.slice(0, i).join(' ').length, words.slice(i).join(' ').length);
  for (let i = 2; i < words.length; i++) if (longest(i) < longest(best)) best = i;
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}

export function StampArt({ art, className }: { art: Art; className?: string }) {
  const lines = portLines(art.port);
  // A shield narrows towards its point, so its picture and words sit higher and the words are a little smaller.
  const { rise, size } = art.shape === 'shield' ? { rise: 6, size: 9.6 } : { rise: 0, size: 10.5 };
  return (
    <svg viewBox="0 0 120 120" className={`${INK[art.ink]} ${className ?? ''}`} fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d={SHAPES[art.shape]} fill="currentColor" fillOpacity="0.08" strokeWidth="3" />
      <path d={SHAPES[art.shape]} strokeWidth="1.3" strokeDasharray="0.1 4" transform="translate(60 60) scale(0.9) translate(-60 -60)" />
      <path d={MOTIFS[art.game] ?? PLAIN_MOTIF} strokeWidth="1.9" transform={`translate(37.5 ${25 - rise}) scale(1.12)`} />
      {/* the canceller's wave, a little too far to the side as always */}
      <path d="M17 60c3-3 6-3 9 0M94 60c3-3 6-3 9 0M19 66c2-2 5-2 7 0M94 66c2-2 5-2 7 0" strokeWidth="1.4" opacity="0.65" />
      <g fill="currentColor" stroke="none" textAnchor="middle" fontSize={size} fontWeight="800" className="font-body">
        {lines.map((line, i) => <text key={line} x="60" y={(lines.length === 1 ? 88 : 83) - rise + i * (size + 1)}>{line}</text>)}
      </g>
    </svg>
  );
}

/** Where a stamp will go. */
export function StampSlot({ art, icon, className }: { art: Art; icon: string; className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={`text-line-strong ${className ?? ''}`} fill="none" stroke="currentColor" aria-hidden="true">
      <path d={SHAPES[art.shape]} strokeWidth="2.4" strokeDasharray="6 6" strokeLinecap="round" strokeLinejoin="round" />
      <text x="60" y="62" textAnchor="middle" dominantBaseline="central" fontSize="40" opacity="0.35" stroke="none" fill="currentColor">{icon}</text>
    </svg>
  );
}
