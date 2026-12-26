// One picture per fish, drawn from its short description; three drawn by hand for what is not a fish.
import { useId } from 'react';
import type { JSX, ReactNode } from 'react';
import { INK, PAPER } from '@/kits/rpg-art-world';
import { entryOf } from '../content';
import type { FishArtSpec, OddityArt } from '../model';
import { BODY, FIN, TAIL, tiltOf, type BodyShape } from './fishShapes';

const LINE = { stroke: INK, strokeWidth: 2.6, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
const FLAT = 'var(--oh-ink-3)';
const AMBER = '#F2A93B';

function Marks({ s, b }: { s: FishArtSpec; b: BodyShape }): ReactNode {
  const dark = `color-mix(in oklab, ${s.a} 68%, ${INK})`;
  switch (s.mark) {
    case 'bars': return <g stroke={dark} strokeWidth="5" strokeLinecap="round" opacity=".75">{[36, 48, 60, 71].map((x) => <path key={x} d={`M${x} 6Q${x - 5} 28 ${x} 46`} fill="none" />)}</g>;
    case 'spots': return <g fill={dark} opacity=".7">{[[38, 31, 3], [49, 23, 3.6], [55, 35, 2.4], [65, 26, 3], [73, 37, 2.6], [44, 42, 2.2], [66, 17, 2]].map(([x, y, r]) => <circle key={`${x}`} cx={x} cy={y} r={r} />)}</g>;
    case 'rope': return (
      <g fill="none" strokeLinecap="round">
        <path d={`M20 ${b.back[1] + 16}Q50 ${b.back[1] + 8} ${b.neck} ${b.back[1] + 15}`} stroke={PAPER} strokeWidth="8" />
        <path d={`M20 ${b.back[1] + 16}Q50 ${b.back[1] + 8} ${b.neck} ${b.back[1] + 15}`} stroke={dark} strokeWidth="8" strokeDasharray="1.5 6.5" />
      </g>
    );
    case 'moss': return (
      <g fill="#4E7A3A">
        {[[34, 4], [45, 1], [57, 0], [69, 2]].map(([x, dy], i) => <path key={x} d={`M${x! - 9} ${b.back[1] + dy! - 5}h18v${8 + (i % 2) * 4}q-3 5 -5 0q-2 5 -5 1q-3 5 -8 -2z`} />)}
      </g>
    );
    default: return null;
  }
}

function Face({ s, b }: { s: FishArtSpec; b: BodyShape }): JSX.Element {
  const [x, y] = b.eye;
  const [mx, my] = b.mouth;
  const r = s.face === 'surprised' ? b.r * 1.22 : b.r;
  return (
    <g fill="none" stroke={INK} strokeLinecap="round" strokeWidth="2.2">
      <circle cx={x} cy={y} r={r} fill={PAPER} strokeWidth="1.8" />
      {s.face === 'sleepy'
        ? <><path d={`M${x - r} ${y + 0.3}a${r} ${r} 0 0 1 ${2 * r} 0z`} fill={s.a} strokeWidth="1.8" /><circle cx={x + 0.8} cy={y + r * 0.45} r={r * 0.32} fill={INK} stroke="none" /></>
        : <circle cx={x + (s.face === 'surprised' ? 0 : 1)} cy={y + (s.face === 'stern' ? 0.7 : 0)} r={r * 0.5} fill={INK} stroke="none" />}
      {s.face === 'stern' && <path d={`M${x - r - 1} ${y - r * 0.95}L${x + r} ${y - r * 0.45}`} />}
      {s.face === 'surprised'
        ? <ellipse cx={mx - 3.4} cy={my + 0.5} rx="2" ry="2.5" fill={INK} stroke="none" />
        : <path d={s.face === 'stern' ? `M${mx - 9} ${my + 3.4}Q${mx - 6} ${my} ${mx - 1.5} ${my + 0.8}` : s.face === 'sleepy' ? `M${mx - 8} ${my + 0.6}Q${mx - 5} ${my + 3.6} ${mx - 1.5} ${my + 0.6}` : `M${mx - 8} ${my + 1.5}L${mx - 1.5} ${my + 0.8}`} />}
      {s.extra === 'brow' && <path d={`M${x - r - 3} ${y - r - 1.5}Q${x} ${y - r - 5.5} ${x + r + 2.5} ${y - r + 0.8}`} strokeWidth="3.6" />}
      {s.extra === 'whiskers' && <path d={`M${mx - 4} ${my + 3}Q${mx + 1} ${my + 8} ${mx + 6} ${my + 6}M${mx - 7} ${my + 4}Q${mx - 5} ${my + 11} ${mx} ${my + 13}`} strokeWidth="1.8" />}
    </g>
  );
}
function Collar({ b }: { b: BodyShape }): JSX.Element {
  // a clean white collar, as worn at meetings
  const x = b.neck - 1;
  const [top, foot] = b === BODY.eel ? [27, 47] : [b.back[1] + 0.8, 56];
  return (
    <g {...LINE} strokeWidth="1.8" fill="#FFFFFF">
      <path d={`M${x} ${top}Q${x + 6} ${(top + foot) / 2} ${x} ${foot}L${x - 6} ${foot - 1}Q${x} ${(top + foot) / 2} ${x - 6} ${top + 0.5}Z`} />
      <path d={`M${x - 1.5} ${foot - 9}l7.5 3l-6 6.5z`} />
    </g>
  );
}

function Fish({ s, silhouette }: { s: FishArtSpec; silhouette?: boolean }): JSX.Element {
  const clip = useId();
  const b = BODY[s.body];
  const tail = s.tail !== 'none' && <path d={TAIL[s.tail]} transform={`translate(${b.root[0]} ${b.root[1]})${s.body === 'eel' ? ' rotate(-28) scale(.72)' : s.body === 'slim' || s.body === 'long' ? ' scale(.86)' : ''}`} />;
  const fin = s.fin !== 'none' && <path d={FIN[s.fin]} transform={`translate(${b.back[0]} ${b.back[1] + 2}) rotate(${tiltOf(s.body)})${s.body === 'eel' ? ' scale(.6)' : ''}`} />;
  if (silhouette) return <g fill={FLAT} opacity=".5" stroke={FLAT} strokeWidth="2.6" strokeLinejoin="round">{tail}{fin}<path d={b.d} />{s.mark === 'lamp' && <circle cx="110" cy="12" r="5" />}</g>;
  const finColor = `color-mix(in oklab, ${s.a} 78%, ${INK})`;
  return (
    <>
      <clipPath id={clip}><path d={b.d} /></clipPath>
      <g fill={finColor} {...LINE}>{tail}{fin}</g>
      <path d={b.d} fill={s.a} />
      <g clipPath={`url(#${clip})`}>
        <path d={s.body === 'eel' ? 'M0 60C24 40 40 48 52 55C70 62 80 54 88 45C96 38 108 42 118 40V74H0Z' : 'M0 46C34 40 78 44 120 41V74H0Z'} fill={s.b} />
        <Marks s={s} b={b} />
      </g>
      <path d={b.d} fill="none" {...LINE} />
      {s.body !== 'eel' && <path d={`M${b.neck} ${b.back[1] + 11}Q${b.neck + 5} 38 ${b.neck} 50`} fill="none" {...LINE} strokeWidth="1.8" opacity=".55" />}
      {s.body !== 'eel' && <path d="M66 43C60 43 53 47 50 54C58 55 65 52 69 46Z" fill={finColor} {...LINE} strokeWidth="2" />}
      {s.extra === 'collar' && <Collar b={b} />}
      <Face s={s} b={b} />
      {s.mark === 'lamp' && (
        <g>
          <path d={`M${b.eye[0] - 3} ${b.eye[1] - b.r - 1}Q${b.eye[0] + 6} 8 109 11`} fill="none" {...LINE} strokeWidth="2.2" />
          <circle cx="110" cy="13" r="10" fill={AMBER} opacity=".3" />
          <circle cx="110" cy="13" r="4.6" fill="#FFE08A" {...LINE} strokeWidth="1.8" />
        </g>
      )}
    </>
  );
}

function Oddity({ art, silhouette }: { art: OddityArt; silhouette?: boolean }): JSX.Element {
  const shape: Record<OddityArt, string> = {
    sock: 'M46 6H74V36C74 42 78 45 87 48C98 52 101 58 98 63C96 67 90 68 82 68H58C49 68 45 62 46 54Z',
    glove: 'M48 68V44C40 41 32 32 30 26C28 21 34 18 38 22L48 31V11C48 5 56 5 56 11V26V7C56 1 64 1 64 7V26V9C64 3 72 3 72 9V28V16C72 11 79 11 79 16V44C79 50 76 52 76 58V68Z',
    handle: 'M56 4C56 1 63 1 63 4V48C63 55 74 55 74 48C74 42 83 42 83 48C83 68 54 68 54 48Z',
  };
  if (silhouette) return <path d={shape[art]} fill={FLAT} opacity=".5" stroke={FLAT} strokeWidth="2.6" strokeLinejoin="round" />;
  if (art === 'sock') return (
    <>
      <path d={shape.sock} fill="#D98A2B" {...LINE} />
      <path d="M46 6H74V17H46Z" fill={PAPER} {...LINE} />
      <path d="M53 7V16M60 7V16M67 7V16" {...LINE} strokeWidth="1.6" />
      <path d="M47 27H73M47 37H74" stroke="#3E9C98" strokeWidth="5" />
      <path d="M85 48C80 54 82 62 88 67C95 67 98 65 98.5 61C99 55 95 51 85 48Z" fill="#B5533C" {...LINE} />
      <path d="M47 56C54 53 60 58 58 67" fill="none" {...LINE} strokeWidth="2" />
      <path d="M46 6H74V36C74 42 78 45 87 48C98 52 101 58 98 63C96 67 90 68 82 68H58C49 68 45 62 46 54Z" fill="none" {...LINE} />
    </>
  );
  if (art === 'glove') return (
    <>
      <path d={shape.glove} fill="#6E9A57" {...LINE} />
      <path d="M48 57H77V68H48Z" fill="#E8C860" {...LINE} />
      <path d="M56 26V33M64 26V33M72 27V33" {...LINE} strokeWidth="2" />
      <path d="M55 42q8 -6 16 0q-8 7 -16 0z" fill="#8FBF6E" stroke="#3B5E2E" strokeWidth="1.6" />
      <path d="M52 62H73" stroke={INK} strokeWidth="1.6" strokeDasharray="3 3" />
      <circle cx="36" cy="24" r="2" fill="#7A5534" /><circle cx="60" cy="9" r="1.8" fill="#7A5534" /><circle cx="76" cy="18" r="1.6" fill="#7A5534" />
    </>
  );
  return (
    <>
      <path d={shape.handle} fill="#9C6238" {...LINE} />
      <path d="M59.5 24V50" stroke="#C98D58" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M55 13H64V21H55Z" fill="#F0E27A" {...LINE} strokeWidth="2" />
      <path d="M59.5 4L52 -1M59.5 4L67 -1M59.5 4V-2" {...LINE} strokeWidth="2" />
      <path d="M64 27C74 26 80 30 84 36C77 36 70 35 64 31Z" fill="#B9A6D9" {...LINE} strokeWidth="1.8" />
    </>
  );
}

export interface FishArtProps {
  /** A species or an oddity. Unknown ids draw nothing. */
  id: string;
  /** Width in pixels: 48 on a peg, 96 on a card, 240 on its own page. */
  size?: number;
  silhouette?: boolean;
  /** Announced by screen readers. Without it the picture is decoration. */
  title?: string;
  className?: string;
}
export function FishArt({ id, size = 96, silhouette, title, className }: FishArtProps): JSX.Element | null {
  const entry = entryOf(id);
  if (!entry) return null;
  return (
    <svg
      viewBox="-6 -4 130 80" width={size} height={Math.round((size * 80) / 130)} className={className} style={{ display: 'block', maxWidth: '100%', overflow: 'visible' }}
      {...(title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true })}
    >
      {entry.kind === 'fish' ? <Fish s={entry.def.art} silhouette={silhouette} /> : <Oddity art={entry.def.art} silhouette={silhouette} />}
    </svg>
  );
}

/** One rope hook for one of you, two crossed ones for both. The shape says it; the words are there for who listens. */
export function Hooks({ both, title, size = 28 }: { both: boolean; title: string; size?: number }): JSX.Element {
  const hook = 'M0 -11V3C0 9 -9 9 -9 3L-9 1M-9 1L-12 4.5M-9 1L-5.5 4';
  return (
    <svg viewBox="-16 -16 32 32" width={size} height={size} role="img" aria-label={title} className="shrink-0" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      {both
        ? <><g transform="rotate(-32) translate(3 0)"><path d={hook} /><circle cy="-12.5" r="1.8" /></g><g transform="scale(-1 1) rotate(-32) translate(3 0)"><path d={hook} /><circle cy="-12.5" r="1.8" /></g></>
        : <g transform="translate(4 0)"><path d={hook} /><circle cy="-12.5" r="1.8" /></g>}
    </svg>
  );
}
