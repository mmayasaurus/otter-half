import { useEffect, useState } from 'react';
import type { JSX } from 'react';
import { MarkIcon } from '@/kits/rpg-art';
import { stream } from '@/kits/rpg-engine';
import type { Id } from '@/kits/rpg-engine';
import { describeSnarl, describeSnarlCenter } from './describe';
import { clampInt, formatPath, parsePath, r1 } from './geom';
import { resolveSnarl, warnUnknown } from './ids';
import { AMBER, INK, PAPER } from './palette';
import { Art, Parts, Rim, inkOf, safeSize, useAwake, useBeats, useLive, useMorph, vars } from './rig';
import type { Vars } from './rig';
import { ANY_SNARL, SNARLS } from './snarls';
import type { Colors, Element, SnarlArt } from './snarls';
import type { KnotView, SnarlCenterProps, SnarlFigureProps } from './types';

const LOOSEN_MS = 600;
const EXIT_MS = 900;
export const SHOWN = [12, 8, 4] as const;
const [CX, CY] = [100, 72];
/** Twelve compass points, written out so no phone's trigonometry can disagree. */
const RING: readonly (readonly [number, number])[] = [
  [0, -1], [0.5, -0.866], [0.866, -0.5], [1, 0], [0.866, 0.5], [0.5, 0.866], [0, 1], [-0.5, 0.866], [-0.866, 0.5], [-1, 0], [-0.866, -0.5], [-0.5, -0.866],
];
/** Who leaves first: the first 4 stay to the end, the next 4 go last but one, and gaps open evenly. */
const RANK = [8, 0, 4, 9, 5, 1, 10, 2, 6, 11, 7, 3];
const LOOKERS = new Set([0, 1, 3]);

interface Placed { i: number; rank: number; x: number; y: number; dx: number; dy: number; deg: number; lag: number }
const layouts = new Map<string, Placed[]>();
/** Twelve places on two rings around the centre, nudged by the Snarl's own id. */
export function snarlLayout(key: string): Placed[] {
  let out = layouts.get(key);
  if (!out) {
    const next = stream('rpg-art-world', `snarl:${key}`);
    out = RING.map(([dx, dy], i) => {
      const r = (i % 2 === 0 ? 46 : 62) + (next() % 5) - 2;
      return {
        i, rank: RANK[i]!, dx, dy, x: r1(CX + dx * r), y: r1(CY + dy * r * 0.7 + (next() % 5) - 2),
        deg: i * 30 + (next() % 17) - 8, lag: next() % 4000,
      };
    }).sort((p, q) => q.rank - p.rank);
    layouts.set(key, out);
  }
  return out;
}

/** How far a piece is drawn in: all of the pull on the outer ring, and only as much on the inner one as leaves the middle open. */
export const pullOf = (art: SnarlArt, i: number, tight: number): number => (i % 2 === 0 ? tight * (art.grip ?? 1) : tight);

const varsOf = (c: Colors): Vars => vars({ '--rw-body': c.body, '--rw-shade': c.shade, '--rw-detail': c.detail, '--rw-prop': c.prop });

/** Shown, on its way out for a moment, or gone. */
function useLeaving(shown: boolean, ms: number): 'in' | 'out' | 'gone' {
  const [state, setState] = useState<'in' | 'gone'>(shown ? 'in' : 'gone');
  useEffect(() => {
    if (shown) {
      setState('in');
      return;
    }
    const t = setTimeout(() => setState('gone'), ms);
    return () => clearTimeout(t);
  }, [shown, ms]);
  if (shown) return 'in';
  return state === 'in' ? 'out' : 'gone';
}

const WAVY = 'M-20 2C-13 -8 -7 -8 0 2C7 12 13 12 20 2';

function Outer({ at, el: now, shown, live, tight, eyes, slack }: {
  at: Placed; el: Element; shown: boolean; live: boolean; tight: number; eyes: boolean; slack: boolean;
}): JSX.Element | null {
  const state = useLeaving(shown, live ? LOOSEN_MS : 0);
  // On its way out a piece keeps the shape it was last held in, whatever the rest of the Snarl turns into.
  const [held, setHeld] = useState(now);
  if (shown && held !== now) setHeld(now);
  const el = shown ? now : held;
  if (state === 'gone') return null;
  const out = state === 'out';
  const turn = el.turns ? at.deg : r1(at.dx * 14);
  const [ex, ey] = el.eyes;
  const pull = { transform: `translate(${r1(-at.dx * tight)}px, ${r1(-at.dy * tight)}px)` };
  return (
    <g transform={`translate(${at.x} ${at.y})`} data-outer={out ? 'loosening' : 'held'}>
      <g className="rw-pull" style={tight ? pull : undefined}>
        <g className={out ? 'rw-loosen' : slack ? 'rw-self rw-sway' : undefined} style={out ? vars({ '--rw-x': `${r1(at.dx * 14)}px`, '--rw-y': `${r1(at.dy * 14)}px` }) : slack ? vars({ '--rw-d': `${-at.lag}ms` }) : undefined}>
          {/* As it lets go, its line shows for a moment: just a wave of slack rope. */}
          {out && <path d={WAVY} fill="none" stroke={inkOf('body')} strokeWidth="6" strokeLinecap="round" />}
          <g className={out ? 'rw-melt' : undefined} transform={`rotate(${turn})`}>
            <Rim parts={el.parts} w={4} />
            <Parts parts={el.parts} />
          </g>
          {eyes && !out && (
            <g transform={el.turns ? `rotate(${turn}) translate(${ex} ${ey}) rotate(${-turn})` : `translate(${ex} ${ey})`} data-eyes="">
              {slack ? <path d="M-6.500 -1H-2M2 -1H6.500" stroke={INK} strokeWidth="2.200" strokeLinecap="round" />
                : <path className="rw-blink" style={vars({ '--rw-d': `${-at.lag}ms` })} d="M-4 0h0M4 0h0" stroke={INK} strokeWidth="4.800" strokeLinecap="round" />}
            </g>
          )}
        </g>
      </g>
    </g>
  );
}

const norm = (d: string): string => formatPath(parsePath(d));
const TIED = norm('M-4 -11 C0 -7 8 -7 8.5 0.5 C9 11 -9 11 -8.500 0.5 C-8 -7 0 -7 4 -11');
const UNTIED = norm('M-13 1 C-11 8 -7 9 -2 9 C3 9 5 6 8 7 C11 8 12 4 13 -1');
const KNOTS_SHOWN = 4;

function Knot({ k, x, live }: { k: KnotView; x: number; live: boolean }): JSX.Element {
  const d = k.untied ? UNTIED : TIED;
  const [first] = useState(d);
  const ref = useMorph(d, live ? 300 : 0);
  return (
    <g transform={`translate(${x} 139)`} data-knot={k.untied ? 'untied' : 'tied'} data-need={k.need}>
      {(k.by === 'a' || k.by === 'b') && <path data-by={k.by} d={k.by === 'a' ? 'M-9 -4.500H-13.500V5.500H-9Z' : 'M9 -4.500H13.500V5.500H9Z'} fill={PAPER} stroke={INK} strokeWidth="1.500" strokeLinejoin="round" />}
      <g ref={ref} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path data-morph="" d={first} fill={k.untied ? 'none' : PAPER} stroke={PAPER} strokeWidth="6" />
        <path data-morph="" d={first} stroke={INK} strokeWidth="2.500" />
      </g>
      <g opacity={k.untied ? 0.4 : undefined}>
        {k.untied && <circle cy="0.5" r="6.500" fill={PAPER} />}
        {k.need === 'any' ? <circle cy="0.5" r="3.600" fill="none" stroke={INK} strokeWidth="1.800" data-any="" />
          : <g transform="translate(-6 -5.500)" data-mark={k.need}><MarkIcon mark={k.need} size={12} /></g>}
      </g>
      {k.untied && <circle cx="13" cy="-1" r="2.400" fill={AMBER} data-tip="" />}
    </g>
  );
}

function KnotRow({ knots, live }: { knots: readonly KnotView[]; live: boolean }): JSX.Element | null {
  if (knots.length === 0) return null;
  const shown = knots.slice(0, KNOTS_SHOWN);
  const more = knots.length - shown.length;
  const step = shown.some((k) => k.untied || k.by === 'a' || k.by === 'b') ? 32 : 26;
  const left = CX - ((shown.length + (more ? 1 : 0) - 1) * step) / 2;
  return (
    <g data-overlay="knots">
      {shown.map((k, i) => <Knot key={i} k={k} x={left + i * step} live={live} />)}
      {more > 0 && (
        <g transform={`translate(${left + shown.length * step} 139)`} data-more={more}>
          <rect x="-10" y="-7" width="20" height="14" rx="7" fill={PAPER} stroke={INK} strokeWidth="1.500" />
          <text y="3.600" fontSize="10" textAnchor="middle" fill={INK}>{`+${more}`}</text>
        </g>
      )}
    </g>
  );
}

function Center({ art }: { art: SnarlArt }): JSX.Element {
  return <g style={varsOf(art.center.colors)}><Rim parts={art.center.parts} w={4} /><Parts parts={art.center.parts} /></g>;
}

const artOf = (snarlId: Id): { key: string; art: SnarlArt } => {
  const s = resolveSnarl(snarlId);
  if (!s) warnUnknown(snarlId.startsWith('center-') ? 'center' : 'snarl', snarlId);
  return { key: s ?? 'any', art: (s && SNARLS[s]) || ANY_SNARL };
};

export function SnarlFigure(p: SnarlFigureProps): JSX.Element {
  const live = useLive(p.still);
  const { key, art } = artOf(p.snarlId);
  const width = safeSize(p.size, 300);
  const phase = clampInt(p.phase, 0, 2) as 0 | 1 | 2;
  const awake = useAwake();
  const { beat, take } = useBeats(p.settled === true, [live ? EXIT_MS : 250], p.onSettled);
  // The end waits for somebody to see it.
  const settled = p.settled === true && (awake || beat > 0);
  const count = settled ? 0 : SHOWN[phase];
  const beads = p.windUpIn === undefined || Number.isNaN(p.windUpIn) ? null : clampInt(p.windUpIn, 0, 3);
  const tight = beads === null || settled ? 0 : 4 * (3 - beads);
  const slack = p.staggered === true && !settled;
  const places = snarlLayout(key);
  const shape = (at: Placed): Element => art.elements[art.byPhase ? phase : at.i % art.elements.length]!;
  const root = { p, label: describeSnarl(p), box: [200, 150] as const, size: [width, (width * 3) / 4] as const, style: varsOf(art.colors) };

  if (p.silhouette) {
    return (
      <Art {...root} live={false}>
        <g opacity="0.35" fill={INK} stroke={INK} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" data-silhouette="">
          {places.map((at) => (
            <g key={at.i} transform={`translate(${at.x} ${at.y}) rotate(${art.elements[0]!.turns ? at.deg : 0})`}>
              {shape(at).parts.filter((s) => s.o || s.k === 'body' || s.k === 'prop').map((s, i) => <path key={i} d={s.d} fill={s.w ? 'none' : undefined} strokeWidth={s.w ? s.w + 2 : 2} />)}
            </g>
          ))}
        </g>
      </Art>
    );
  }
  const ring = (odd: 0 | 1): JSX.Element[] => places.filter((at) => at.i % 2 === odd).map((at) => (
    <Outer key={`${at.i}.${take}`} at={at} el={shape(at)} shown={at.rank < count} live={live} tight={pullOf(art, at.i, tight)} eyes={LOOKERS.has(at.rank)} slack={slack} />
  ));
  return (
    <Art {...root} live={live}>
      <ellipse cx={CX} cy="131" rx={settled ? 26 : 66 - phase * 10} ry="4" fill={INK} opacity="0.18" />
      <g transform={slack ? `rotate(6 ${CX} 128)` : undefined} data-tilt={slack ? 6 : 0}>
        <g className={beads === 0 && !settled ? 'rw-ground rw-coil-big' : undefined}>
          {art.back && !settled && <g className={live ? 'rw-face' : undefined} data-back=""><Rim parts={art.back.map((s) => ({ ...s, o: true }))} w={4} /><Parts parts={art.back} /></g>}
          {!settled && <ellipse cx={CX} cy={CY} rx="40" ry="32" fill={INK} opacity={[0.92, 0.6, 0.28][phase]} data-hollow="" />}
          {ring(art.outerOnTop ? 0 : 1)}
          <g className="rw-pull" data-center="" transform={settled ? 'translate(73 76) scale(1.125)' : 'translate(77 49) scale(0.9583)'}>
            <g className={settled && !live ? 'rw-fade' : settled && beat === 0 ? 'rw-rest' : undefined}><Center art={art} /></g>
          </g>
          {ring(art.outerOnTop ? 1 : 0)}
        </g>
      </g>
      {settled && <path className="rw-twinkle" data-glint="" d="M134 74L136.500 82.500L145 85L136.500 87.500L134 96L131.500 87.500L123 85L131.500 82.500Z" fill={AMBER} />}
      {slack && ['M66 12C60 4 72 -2 74 6', 'M96 6C90 -4 104 -8 105 1', 'M128 10C124 1 137 -2 138 6'].map((d, i) => (
        <g key={i} className="rw-drift" style={vars({ '--rw-d': `${-i * 900}ms` })} fill="none" strokeLinecap="round" data-curl="">
          <path d={d} stroke={PAPER} strokeWidth="5.400" />
          <path d={d} stroke={INK} strokeWidth="2.200" />
        </g>
      ))}
      {beads === 0 && !settled && [PAPER, INK].map((c, i) => <path key={c} data-ticks="" d="M72 6L68 -3M100 2V-8M128 6L132 -3" fill="none" stroke={c} strokeWidth={i ? 2.4 : 6} strokeLinecap="round" />)}
      {beads !== null && beads > 0 && !settled && (
        <g data-overlay="beads">
          {Array.from({ length: beads }, (_, i) => <circle key={i} cx={CX + (i - (beads - 1) / 2) * 11} cy="120" r="3.400" fill={PAPER} stroke={INK} strokeWidth="2" data-bead="" />)}
        </g>
      )}
      {!settled && <KnotRow knots={p.knots} live={live} />}
    </Art>
  );
}

/** What was in the middle of it all along. */
export function SnarlCenter(p: SnarlCenterProps): JSX.Element {
  const size = safeSize(p.size, 72);
  const { art } = artOf(p.snarlId);
  return (
    <Art p={p} label={describeSnarlCenter(p.snarlId)} box={[48, 48]} size={[size, size]} live={useLive(p.still)}>
      <Center art={art} />
    </Art>
  );
}
