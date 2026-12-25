// The eight habitats, each as a far layer (behind the water) and a feature layer (in and over it).
// Everything is drawn from seeded primitives, so a place looks the same on every phone and every render.
import type { CSSProperties, ReactElement } from 'react';
import { rng } from '../seeded';
import type { Destination, Habitat } from '../types';
import { blob, darken, leaf, lighten, mix, r1, ripple, spark } from './paint';

export interface SceneProps {
  dest: Destination;
  /** y of the water's top edge */
  top: number;
  /** false for thumbnails: big shapes only */
  fine: boolean;
  /** prefix for ids inside this svg */
  uid: string;
  /** after dark the sun is left out; DestinationArt hangs the moon in its place */
  night?: boolean;
}
type Layer = (p: SceneProps) => ReactElement;

/** Where the moon hangs at night: where the sun was, or near it. The cave and the bay have their own light. */
export const MOON_AT: Partial<Record<Habitat, [x: number, y: number]>> = {
  'home-shallows': [262, 66], 'kelp-forest': [180, 28], estuary: [104, 58], 'sand-flats': [288, 60], pier: [92, 56], reef: [262, 40],
};

/** Where the water starts at mid tide, moved by the tide. A cut-away of the kelp forest sits higher. */
export const WATER_SHIFT: Partial<Record<Habitat, number>> = { 'kelp-forest': -62, 'sand-flats': -8, 'sea-cave': 22 };

// ---- pieces ----------------------------------------------------------------------------------------------------

function Kelp({ seed, x, base, top, lean = 0, color, size = 1, fine }: {
  seed: string; x: number; base: number; top: number; lean?: number; color: string; size?: number; fine: boolean;
}): ReactElement {
  const r = rng(seed);
  const h = base - top;
  const gap = (fine ? 15 : 24) * size;
  const n = Math.max(3, Math.floor(h / gap));
  const at = (t: number): [number, number] => [x + lean * t + Math.sin(t * 5 + x) * 3 * size, base - h * t];
  const [tx, ty] = at(1);
  const [mx, my] = at(0.5);
  return (
    <g className="pwk-sway" style={{ animationDelay: `${-r1(r.next() * 5)}s` }}>
      <path d={`M${x} ${base}Q${r1(mx + 4 * size)} ${r1(my)} ${r1(tx)} ${r1(ty)}`} stroke={darken(color, 0.22)} strokeWidth={2.4 * size} fill="none" strokeLinecap="round" />
      {Array.from({ length: n }, (_, i) => {
        const t = (i + 1) / n;
        const [lx, ly] = at(t);
        const side = i % 2 ? 1 : -1;
        const len = (17 + r.next() * 9) * size * (0.75 + 0.35 * t);
        const tilt = (r.next() * 22 + 8) * -1;
        const fill = mix(color, '#d9c45a', 0.1 + 0.32 * t * r.next());
        return (
          <g key={i} transform={`translate(${r1(lx)} ${r1(ly)}) scale(${side} 1) rotate(${r1(tilt)})`}>
            <path d={leaf(r1(len), r1(3.6 * size))} fill={fill} />
            <ellipse cx={2.2 * size} cy={0} rx={2.7 * size} ry={2 * size} fill={mix(color, '#e8d27a', 0.55)} />
          </g>
        );
      })}
    </g>
  );
}

function Cloud({ x, y, s, fill, opacity = 0.7 }: { x: number; y: number; s: number; fill: string; opacity?: number }): ReactElement {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`} fill={fill} opacity={opacity}
      d="M-30 8C-38 8-38-1-29-2C-28-11-15-13-10-7C-4-15 11-13 12-4C22-7 31 0 26 8Z"
    />
  );
}

function Fish({ x, y, s, color }: { x: number; y: number; s: number; color: string }): ReactElement {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-9 0C-5-6 4-6 8 0C4 6-5 6-9 0ZM-8 0L-15-5C-13-1-13 1-15 5Z" fill={color} />
      <path d="M-2-4.4C1-8 4-6 4-3.6Z" fill={darken(color, 0.12)} />
      <circle cx="4.4" cy="-1" r="1.1" fill="#2b2a33" />
    </g>
  );
}

function Mussels({ seed, x, y, n, spread, color }: { seed: string; x: number; y: number; n: number; spread: number; color: string }): ReactElement {
  const r = rng(seed);
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const px = x + (r.next() - 0.5) * spread;
        const py = y + (r.next() - 0.5) * 9;
        const turn = r.int(-60, 60);
        return (
          <g key={i} transform={`translate(${r1(px)} ${r1(py)}) rotate(${turn})`}>
            <path d="M0-6C4.4-4 4.2 4 0 6C-4.2 4-4.4-4 0-6Z" fill={mix(color, '#6f86c4', r.next() * 0.35)} />
            <path d="M1.4-3.4C2.8-1 2.6 1.6 1.4 3.4" stroke="#a9b9e2" strokeWidth=".8" fill="none" opacity=".7" />
          </g>
        );
      })}
    </g>
  );
}

function Sparks({ seed, n, x0, x1, y0, y1, color, size = 2 }: {
  seed: string; n: number; x0: number; x1: number; y0: number; y1: number; color: string; size?: number;
}): ReactElement {
  const r = rng(seed);
  return (
    <g fill={color}>
      {Array.from({ length: n }, (_, i) => {
        const x = r1(x0 + r.next() * (x1 - x0));
        const y = r1(y0 + r.next() * (y1 - y0));
        const s = 0.5 + r.next();
        const style = { animationDelay: `${-r1(r.next() * 3.4)}s`, animationDuration: `${r1(1.8 + r.next() * 2.4)}s` };
        return i % 6 === 0
          ? <path key={i} className="pwk-glim" style={style} d={spark(x, y, size * 2.1 * s)} />
          : <circle key={i} className="pwk-glim" style={style} cx={x} cy={y} r={r1(size * 0.62 * s)} opacity=".85" />;
      })}
    </g>
  );
}

const bird = (x: number, y: number, s: number): string => `M${x - 6 * s} ${y - 2 * s}Q${x - 3 * s} ${y - 5 * s} ${x} ${y}Q${x + 3 * s} ${y - 5 * s} ${x + 6 * s} ${y - 2 * s}`;

// ---- home shallows ---------------------------------------------------------------------------------------------

const homeFar: Layer = ({ dest, fine, night }) => {
  const { sky, water, accent } = dest.palette;
  return (
    <g>
      {!night && <><circle cx="262" cy="74" r="38" fill="#fff3d2" opacity=".45" /><circle cx="262" cy="74" r="22" fill="#fff0c4" /></>}
      {fine && <><Cloud x={92} y={48} s={0.95} fill="#fff8ea" /><Cloud x={318} y={38} s={0.6} fill="#fff8ea" /></>}
      <path d="M-10 172V104C22 92 50 98 78 110C108 100 134 116 160 126C186 132 206 142 226 156L240 172Z" fill={mix(water, sky, 0.55)} />
      <path d="M-10 172V122C16 114 44 118 66 130C92 126 116 138 138 150L156 172Z" fill={mix(water, accent, 0.24)} />
      {fine && <g fill={mix(water, '#2f6a5a', 0.55)}>{[[14, 119, 9], [28, 116, 12], [42, 119, 8], [62, 128, 7]].map(([x, y, s]) => <path key={x} d={blob(`tree${x}`, x!, y! - s! * 0.4, s!, s! * 0.8)} />)}</g>}
      {fine && <path d={`${bird(196, 66, 1)}${bird(212, 58, 0.7)}`} stroke={darken(sky, 0.45)} strokeWidth="1.6" fill="none" strokeLinecap="round" />}
    </g>
  );
};

const homeFeature: Layer = ({ dest, top, fine }) => {
  const kelp = '#5d8a4a';
  const r = rng('home-canopy');
  return (
    <g>
      <path d="M-10 250V226C50 212 110 222 170 226C240 230 300 214 370 222V250Z" fill="#e9cf9f" opacity=".75" />
      <Kelp seed="last" x={150} base={236} top={top - 3} lean={-6} color={kelp} size={0.85} fine={fine} />
      {[246, 276, 304, 334].map((x, i) => <Kelp key={x} seed={`home${x}`} x={x} base={244} top={top - 6 + (i % 2) * 4} lean={i % 2 ? 9 : -7} color={kelp} size={1.05} fine={fine} />)}
      {fine && (
        <g>
          {Array.from({ length: 9 }, (_, i) => {
            const x = 226 + i * 15 + r.next() * 6;
            return <path key={i} transform={`translate(${r1(x)} ${r1(top + 3 + r.next() * 8)}) rotate(${r.int(-9, 9)})`} d={leaf(24, 3.4)} fill={mix(kelp, '#d9c45a', r.next() * 0.5)} />;
          })}
          <path d={blob('shell-stone', 62, 226, 15, 8)} fill="#c39a78" /><path d={blob('shell-stone2', 84, 231, 9, 5)} fill="#a98467" />
          <path d="M108 232L111 224L114 231L121 230L116 236L118 243L111 239L105 243L106 236L101 231Z" fill={dest.palette.accent} />
        </g>
      )}
    </g>
  );
};

// ---- kelp forest -------------------------------------------------------------------------------------------------

const forestFar: Layer = ({ dest, fine, night }) => (
  <g>
    {!night && <><circle cx="180" cy="26" r="60" fill="#fff6cf" opacity=".55" /><circle cx="180" cy="26" r="17" fill="#fffbe6" /></>}
    {fine && <><Cloud x={70} y={34} s={0.8} fill="#ffffff" opacity={0.6} /><Cloud x={302} y={28} s={0.65} fill="#ffffff" opacity={0.6} /></>}
    <path d="M-10 90C40 62 74 74 110 82C160 66 220 72 262 80C300 66 340 70 370 78V120H-10Z" fill={mix(dest.palette.water, dest.palette.sky, 0.62)} />
  </g>
);

const forestFeature: Layer = ({ dest, top, fine, uid }) => {
  const { water, accent } = dest.palette;
  return (
    <g>
      <defs>
        <linearGradient id={`${uid}-ray`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffeeb0" stopOpacity=".62" /><stop offset="1" stopColor="#ffeeb0" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g fill={darken(water, 0.18)} opacity=".55">
        {[34, 92, 152, 214, 268, 326].map((x) => <path key={x} d={`M${x} 250Q${x + 5} ${(250 + top) / 2} ${x - 2} ${top + 4}L${x + 2} ${top + 4}Q${x + 9} ${(250 + top) / 2} ${x + 5} 250Z`} />)}
      </g>
      <g fill={`url(#${uid}-ray)`} style={{ mixBlendMode: 'screen' }}>
        <path className="pwk-glim" d={`M118 ${top}L142 ${top}L112 244L64 244Z`} />
        <path className="pwk-glim" style={{ animationDelay: '-1.4s' }} d={`M176 ${top}L206 ${top}L214 244L160 244Z`} />
        <path className="pwk-glim" style={{ animationDelay: '-2.3s' }} d={`M246 ${top}L264 ${top}L312 244L272 244Z`} />
      </g>
      <path d="M-10 250V224C24 212 58 226 92 222C140 214 176 228 220 224C268 216 316 228 370 218V250Z" fill={darken(water, 0.42)} />
      {fine && <g>{[[38, 222, 14, 9], [120, 220, 11, 7], [246, 222, 15, 9], [318, 221, 12, 8]].map(([x, y, w, h]) => <path key={x} d={blob(`rock${x}`, x!, y!, w!, h!)} fill={darken(water, 0.3)} />)}
        <path d="M96 222L99 213L102 221L111 220L104 226L107 234L99 229L91 234L94 226L87 220Z" fill="#d8694f" />
        <circle cx="222" cy="223" r="6" fill="#7a5a93" /><circle cx="222" cy="223" r="3" fill="#a98bc4" /></g>}
      <Kelp seed="tg1" x={26} base={236} top={top - 2} lean={8} color="#6d8f3a" size={1.25} fine={fine} />
      <Kelp seed="tg2" x={72} base={240} top={top + 2} lean={-8} color="#55803f" size={1} fine={fine} />
      <Kelp seed="tg3" x={300} base={240} top={top - 1} lean={-6} color="#55803f" size={1.05} fine={fine} />
      <Kelp seed="tg4" x={340} base={236} top={top - 3} lean={-10} color="#6d8f3a" size={1.3} fine={fine} />
      <g className="pwk-swim">
        <Fish x={142} y={top + 58} s={1.15} color="#ee8a35" /><Fish x={166} y={top + 74} s={0.85} color={mix('#ee8a35', accent, 0.4)} />
        {fine && <Fish x={122} y={top + 82} s={0.7} color="#ee8a35" />}
      </g>
      {fine && <g className="pwk-swim" style={{ animationDuration: '10s', animationDirection: 'alternate-reverse' }}><g transform={`translate(246 ${top + 44}) scale(-1 1)`}><Fish x={0} y={0} s={0.8} color={accent} /></g></g>}
      {fine && <g>{Array.from({ length: 10 }, (_, i) => <path key={i} transform={`translate(${-8 + i * 11 + (i > 4 ? 236 : 0)} ${top + 1 + (i % 3) * 2}) rotate(${(i % 5) * 4 - 8})`} d={leaf(25, 3.2)} fill={i % 2 ? '#86a046' : '#a3ad4e'} />)}</g>}
    </g>
  );
};

// ---- estuary -------------------------------------------------------------------------------------------------------

const sloughFar: Layer = ({ dest, fine, night }) => {
  const { sky, water, accent } = dest.palette;
  return (
    <g>
      {!night && <circle cx="104" cy="66" r="19" fill="#fbf7e6" opacity=".9" />}
      {fine && <><Cloud x={226} y={44} s={1.1} fill="#f7f8f2" /><Cloud x={42} y={34} s={0.6} fill="#f7f8f2" /></>}
      <path d="M-10 170V112C40 104 96 108 132 116C176 106 236 104 284 110C320 104 350 104 370 108V170Z" fill={mix(water, sky, 0.5)} />
      <path d="M-10 170V126C30 118 78 122 116 132L150 142L118 170ZM370 170V122C330 114 286 120 250 130L212 142L246 170Z" fill={mix(accent, '#8a8a5c', 0.42)} />
      {fine && <path d="M0 150H360" stroke={lighten(sky, 0.6)} strokeWidth="6" opacity=".35" strokeLinecap="round" />}
    </g>
  );
};

const sloughFeature: Layer = ({ dest, top, fine }) => {
  const { accent, water } = dest.palette;
  const r = rng('eelgrass');
  const mud = '#8b7560';
  return (
    <g>
      <path d={`M-10 250V${top + 6}C24 ${top + 4} 54 ${top + 18} 76 ${top + 44}C92 ${top + 66} 104 226 122 250Z`} fill={mud} />
      <path d={`M-10 ${top + 6}C24 ${top + 4} 54 ${top + 18} 76 ${top + 44}C60 ${top + 34} 26 ${top + 22}-10 ${top + 24}Z`} fill={mix(accent, '#7d8a45', 0.35)} />
      {/* the slide */}
      <path d={`M34 ${top + 18}C44 ${top + 34} 58 ${top + 50} 88 ${top + 72}`} stroke={lighten(mud, 0.34)} strokeWidth="9" fill="none" strokeLinecap="round" opacity=".85" />
      {fine && <path d={`M35 ${top + 16}C45 ${top + 32} 60 ${top + 48} 88 ${top + 69}`} stroke="#fff" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity=".55" />}
      <path d={`M370 250V${top + 12}C340 ${top + 10} 312 ${top + 24} 300 ${top + 46}C292 ${top + 66} 286 230 268 250Z`} fill={darken(mud, 0.1)} />
      <path d={`M370 ${top + 12}C340 ${top + 10} 312 ${top + 24} 300 ${top + 46}C320 ${top + 32} 344 ${top + 28} 370 ${top + 30}Z`} fill={mix(accent, '#7d8a45', 0.5)} />
      {/* bulrushes */}
      {[[318, 62], [330, 78], [343, 66], [354, 84], [12, 58], [22, 44]].slice(0, fine ? 6 : 4).map(([x, h], i) => (
        <g key={x} className="pwk-sway" style={{ animationDelay: `${-i}s` }}>
          <path d={`M${x} ${top + 28}Q${x! + 3} ${top + 28 - h! / 2} ${x! + 6} ${top + 28 - h!}`} stroke="#75853f" strokeWidth="2" fill="none" strokeLinecap="round" />
          <rect x={x! + 3.2} y={top + 18 - h!} width="5.6" height="17" rx="2.8" fill="#7a4f35" />
          <path d={`M${x} ${top + 28}Q${x! + 10} ${top + 12 - h! / 4} ${x! + 15} ${top + 20 - h! / 2}`} stroke="#8c9c4c" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </g>
      ))}
      {/* eelgrass, all leaning one way */}
      <g fill="none" strokeLinecap="round">
        {Array.from({ length: fine ? 26 : 13 }, (_, i) => {
          const x = 118 + (i * 158) / (fine ? 26 : 13) + r.next() * 5;
          const h = 28 + r.next() * 30;
          return <path key={i} className="pwk-sway" style={{ animationDelay: `${-r1(r.next() * 5)}s` }} d={`M${r1(x)} 246q3 ${r1(-h * 0.6)} ${r1(13 + r.next() * 11)} ${r1(-h)}`} stroke={mix(accent, i % 3 ? water : '#5f7f3a', 0.45)} strokeWidth={r1(2 + r.next() * 1.4)} />;
        })}
      </g>
      {/* a heron who has been there a while */}
      {fine && (
        <g transform={`translate(196 ${top + 8})`}>
          <path d="M-2 0V-12M3 0V-12" stroke="#5e6b73" strokeWidth="1.3" />
          <path d="M-8-12C-6-19 4-20 8-13C4-9-4-9-8-12Z" fill="#8b9ba6" /><path d="M5-15C9-20 3-24 6-29" stroke="#a9b6bf" strokeWidth="2.6" fill="none" strokeLinecap="round" />
          <circle cx="6.4" cy="-30" r="2.4" fill="#a9b6bf" /><path d="M8-31L17-29L8-28.6Z" fill="#d7a548" />
        </g>
      )}
    </g>
  );
};

// ---- sand flats ----------------------------------------------------------------------------------------------------

const flatsFar: Layer = ({ dest, fine, night }) => {
  const { sky, water } = dest.palette;
  return (
    <g>
      {!night && <><circle cx="288" cy="62" r="32" fill="#fff6d8" opacity=".55" /><circle cx="288" cy="62" r="17" fill="#fffaf0" /></>}
      {fine && <><Cloud x={74} y={52} s={1.15} fill="#fffaf0" /><Cloud x={186} y={36} s={0.7} fill="#fffaf0" /></>}
      <path d="M-10 160V118C34 110 70 114 120 116C178 108 226 114 268 118C306 112 340 112 370 114V160Z" fill={mix(water, sky, 0.45)} />
      <path d="M-10 160V124C54 118 108 122 164 124C220 118 300 120 370 122V160Z" fill="#d9c08c" opacity=".7" />
    </g>
  );
};

const flatsFeature: Layer = ({ dest, top, fine }) => {
  const { accent, water, sky } = dest.palette;
  const r = rng('flats');
  const sand = '#ecd3a4';
  const s = top + 30;
  return (
    <g>
      <path d={`M-10 250V${s + 10}C40 ${s - 4} 92 ${s + 8} 146 ${s + 2}C206 ${s - 8} 268 ${s + 10} 370 ${s - 4}V250Z`} fill={sand} />
      <path d={`M-10 ${s + 10}C40 ${s - 4} 92 ${s + 8} 146 ${s + 2}C206 ${s - 8} 268 ${s + 10} 370 ${s - 4}`} stroke="#fff" strokeWidth="3" fill="none" opacity=".7" />
      {/* left-behind water */}
      <path d={blob('pool-a', 250, s + 42, 56, 11, 9)} fill={mix(water, sky, 0.3)} /><path d={blob('pool-b', 74, s + 30, 34, 6.5, 8)} fill={mix(water, sky, 0.3)} />
      <path d={ripple(222, s + 40, 40)} stroke="#fff" strokeWidth="1.5" fill="none" opacity=".7" strokeLinecap="round" />
      <g stroke={darken(sand, 0.16)} strokeWidth="1.5" fill="none" strokeLinecap="round" opacity=".75">
        {Array.from({ length: fine ? 22 : 9 }, (_, i) => {
          const y = s + 14 + (i % 7) * 10 + r.next() * 4;
          return y < 240 ? <path key={i} d={ripple(r.next() * 330, y, 22 + r.next() * 30, 2.2)} /> : null;
        })}
      </g>
      {/* small greetings from below */}
      {[[146, s + 34, 1], [168, s + 46, 0.75], [312, s + 24, 0.8]].map(([x, y, k], i) => (
        <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
          <ellipse cx="0" cy="1" rx="6" ry="2" fill={darken(sand, 0.26)} />
          <g className="pwk-spray" style={{ animationDelay: `${-i * 1.3}s` }}>
            <path d="M0 0C-1-12-3-18-8-21M0 0C1-13 3-20 9-22M0 0V-25" stroke={mix(water, '#ffffff', 0.45)} strokeWidth="2.6" fill="none" strokeLinecap="round" />
            <circle cx="-10" cy="-20" r="1.7" fill="#fff" /><circle cx="12" cy="-20" r="1.5" fill="#fff" /><circle cx="1" cy="-30" r="1.6" fill="#fff" />
          </g>
        </g>
      ))}
      {fine && (
        <g>
          <g transform={`translate(40 ${s + 50})`}><path d="M-11 5C-11-7 11-7 11 5C6 8-6 8-11 5Z" fill={accent} /><path d="M0 6V-3.6M-5 6L-7-1M5 6L7-1" stroke={darken(accent, 0.2)} strokeWidth="1.2" /></g>
          <g transform={`translate(112 ${s + 58})`}><circle r="8" fill="#f7ead0" /><path d="M0-1L0-6M-1 0L-5-3M1 0L5-3M-1 1L-3 5M1 1L3 5" stroke="#cfb184" strokeWidth="1.5" strokeLinecap="round" /></g>
          {[[196, 14], [207, 16], [219, 13], [233, 17]].map(([x, y]) => (
            <g key={x} transform={`translate(${x} ${s + y!})`}><path d="M-1 0V5M2 0V5" stroke="#8d7355" strokeWidth=".9" /><path d="M-6-1C-4-6 3-6 5-2C3 1-3 1.6-6-1Z" fill="#b99a72" /><circle cx="5" cy="-4.4" r="2.2" fill="#d8bf98" /><path d="M7-4.4L10.4-3.8L7-3.4Z" fill="#5b4a3a" /></g>
          ))}
        </g>
      )}
    </g>
  );
};

// ---- pier ----------------------------------------------------------------------------------------------------------

const WOOD = '#8a5a41';

const pierFar: Layer = ({ dest, fine, night }) => {
  const { sky, water, accent } = dest.palette;
  return (
    <g>
      {!night && <><circle cx="84" cy="102" r="44" fill="#ffd9a8" opacity=".5" /><circle cx="84" cy="102" r="24" fill="#ffdca6" /></>}
      {fine && <><Cloud x={152} y={48} s={1.1} fill={mix(sky, accent, 0.18)} opacity={0.75} /><Cloud x={44} y={34} s={0.75} fill={mix(sky, accent, 0.24)} opacity={0.75} /></>}
      <path d="M-10 172V128C34 118 60 128 108 124C158 116 192 128 236 126C286 122 330 126 370 120V172Z" fill={mix(water, sky, 0.52)} />
      {fine && <path d={`${bird(204, 74, 1)}${bird(222, 84, 0.7)}${bird(188, 88, 0.6)}`} stroke={darken(sky, 0.5)} strokeWidth="1.6" fill="none" strokeLinecap="round" />}
    </g>
  );
};

function Post({ seed, x, w, y, bottom, fine }: { seed: string; x: number; w: number; y: number; bottom: number; fine: boolean }): ReactElement {
  const r = rng(seed);
  const foot = bottom - y;
  return (
    <g>
      <path d={`M${x} ${y}L${x + w} ${y}L${x + w + 1.5} ${bottom}L${x - 1.5} ${bottom}Z`} fill={WOOD} />
      <path d={`M${x + w * 0.62} ${y}L${x + w} ${y}L${x + w + 1.5} ${bottom}L${x + w * 0.66} ${bottom}Z`} fill={darken(WOOD, 0.28)} />
      {fine && <path d={`M${x + w * 0.3} ${y + 8}V${y + foot * 0.4}M${x + w * 0.46} ${y + foot * 0.2}V${y + foot * 0.52}`} stroke={darken(WOOD, 0.3)} strokeWidth="1" opacity=".6" />}
      {Array.from({ length: fine ? Math.round(w) : 4 }, (_, i) => (
        <circle key={i} cx={r1(x + 1 + r.next() * (w - 2))} cy={r1(bottom - r.next() * foot * 0.36)} r={r1(1.2 + r.next() * w * 0.11)} fill={i % 3 ? '#e6dccb' : '#cbbda6'} />
      ))}
    </g>
  );
}

const pierFeature: Layer = ({ dest, top, fine }) => {
  const { accent, water } = dest.palette;
  const posts = [[96, 8, 0.4], [136, 10, 0.52], [184, 13, 0.68], [244, 17, 0.84], [318, 22, 1]] as const;
  const deck = (k: number): number => 104 - k * 32;
  const foot = (k: number): number => top + 10 + k * 40;
  return (
    <g>
      {posts.map(([x, w, k]) => <Post key={x} seed={`post${x}`} x={x} w={w} y={deck(k) + 2} bottom={foot(k)} fine={fine} />)}
      <path d="M74 93L370 62V78L74 99Z" fill={mix(WOOD, '#d9a87c', 0.3)} /><path d="M74 99L370 78V87L74 102Z" fill={darken(WOOD, 0.22)} />
      {fine && <path d="M112 90V98M150 86V96M192 82V94M238 77V91M288 72V87M340 66V83" stroke={darken(WOOD, 0.26)} strokeWidth="1.3" />}
      {/* rope and lamp */}
      <path d={`M188 98Q216 ${122} 249 96`} stroke="#d8bb8a" strokeWidth="2.6" fill="none" />
      {fine && <path d="M263 95V112" stroke="#5d4636" strokeWidth="1.6" />}
      {fine && <g><circle cx="263" cy="121" r="15" fill="#ffd27a" opacity=".28" className="pwk-glim" /><rect x="257.5" y="112" width="11" height="15" rx="4" fill="#ffdb8c" /><path d="M256 113H270M257 127H269" stroke="#5d4636" strokeWidth="2.2" strokeLinecap="round" /></g>}
      {/* the last ladder */}
      <path d={`M334 80L338 ${top + 66}M350 78L354 ${top + 66}`} stroke={darken(WOOD, 0.4)} strokeWidth="3" strokeLinecap="round" />
      <path d={[0, 1, 2, 3, 4, 5].slice(0, fine ? 6 : 4).map((i) => `M${335 + i * 0.7} ${94 + i * 18}H${351 + i * 0.7}`).join('')} stroke={darken(WOOD, 0.4)} strokeWidth="2.6" strokeLinecap="round" />
      {/* reflections and waterline */}
      <g className="pwk-drift" fill="none" strokeLinecap="round">
        {posts.map(([x, w, k]) => (
          <g key={x}>
            <path d={`${ripple(x - w * 0.6, foot(k) + 1, w * 2.2)}`} stroke={lighten(water, 0.6)} strokeWidth="2" opacity=".85" />
            <path d={`${ripple(x - 1, foot(k) + 9 * k + 2, w * 1.2)}${ripple(x + 1, foot(k) + 18 * k + 2, w * 0.9)}`} stroke={darken(WOOD, 0.2)} strokeWidth={2.4 * k} opacity=".5" />
          </g>
        ))}
        <path d={`${ripple(20, top + 22, 48)}${ripple(48, top + 34, 30)}${ripple(30, top + 48, 60)}`} stroke={mix(accent, '#ffd9a8', 0.72)} strokeWidth="2.6" opacity=".75" />
      </g>
    </g>
  );
};

// ---- reef -----------------------------------------------------------------------------------------------------------

const reefFar: Layer = ({ dest, fine }) => {
  const { sky, water, accent } = dest.palette;
  return (
    <g>
      {fine && <><Cloud x={96} y={46} s={1.2} fill="#ffffff" opacity={0.8} /><Cloud x={214} y={66} s={0.7} fill="#ffffff" opacity={0.65} /></>}
      <path d="M-10 172V136C18 120 30 98 52 96C64 95 70 108 82 116C96 112 108 126 122 172Z" fill={mix(accent, sky, 0.52)} />
      <path d="M150 172C156 148 168 136 178 138C188 140 192 152 206 172Z" fill={mix(accent, sky, 0.62)} />
      <path d="M-10 172V150H370V172Z" fill={mix(water, sky, 0.4)} />
      {fine && <path d={`${bird(140, 82, 1)}${bird(158, 74, 0.7)}`} stroke={mix(accent, sky, 0.2)} strokeWidth="1.6" fill="none" strokeLinecap="round" />}
    </g>
  );
};

const reefFeature: Layer = ({ dest, top, fine }) => {
  const { accent, water } = dest.palette;
  const rock = '#4c5266';
  const steps: [x: number, y: number][] = [[322, 62], [286, 84], [246, 108], [206, 134], [168, 162], [126, 192]];
  let d = 'M370 250V48C350 46 336 50 330 60';
  steps.forEach(([x, y]) => { d += `L${x + 2} ${y}Q${x - 4} ${y} ${x - 4} ${y + 6}L${x - 5} ${y + 18}`; });
  d += 'L100 250Z';
  return (
    <g>
      <path d={d} fill={rock} />
      {steps.map(([x, y], i) => <path key={x} d={`M${x - 3} ${y + 4}Q${x} ${y} ${x + 5} ${y}H${x + 38 + i}V${y + 5}H${x + 4}Z`} fill={lighten(rock, 0.24)} />)}
      <path d="M370 250V110C346 130 330 170 300 196C270 220 240 236 214 250Z" fill={darken(rock, 0.24)} opacity=".6" />
      {steps.slice(1).map(([x, y], i) => <Mussels key={x} seed={`m${x}`} x={x + 24} y={y + 16} n={fine ? 9 : 4} spread={42} color={i % 2 ? accent : darken(accent, 0.2)} />)}
      {fine && (
        <g>
          {[[300, 104], [262, 128], [338, 92]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}><circle r="5.4" fill="#7fb08a" /><circle r="2.2" fill="#c9e3b4" /><path d="M0-5.4V-3M0 5.4V3M5.4 0H3M-5.4 0H-3M3.8-3.8L2-2M-3.8 3.8L-2 2M3.8 3.8L2 2M-3.8-3.8L-2-2" stroke="#d6ecc8" strokeWidth="1.2" /></g>)}
          <path d="M218 178L221 169L225 177L234 177L227 183L229 192L221 187L213 191L216 182L209 177Z" fill="#e39a5a" />
        </g>
      )}
      {/* the swell climbing the steps, with a crown of foam where it meets them */}
      <g className="pwk-drift-back">
        <path d={`M-20 250V${top + 34}C30 ${top + 24} 70 ${top + 40} 108 ${top + 28}C144 ${top + 17} 168 ${top + 4} 204 ${top + 6}C202 ${top + 24} 172 ${top + 32} 166 ${top + 48}C160 ${top + 62} 130 ${top + 64} 122 ${top + 80}C116 ${top + 94} 110 ${top + 104} 98 250Z`} fill={mix(water, '#bfe3ea', 0.3)} />
        <path d={`M40 ${top + 40}C70 ${top + 44} 92 ${top + 44} 118 ${top + 35}C146 ${top + 25} 164 ${top + 16} 186 ${top + 14}M70 ${top + 56}C96 ${top + 58} 120 ${top + 50} 146 ${top + 38}`} stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" opacity=".55" />
      </g>
      <g className="pwk-spray">
        {([['#cfe6ec', 3], ['#ffffff', 0]] as const).map(([fill, dy]) => (
          <g key={fill} fill={fill}>
            {[[205, 1, 6], [197, 4, 10], [184, 10, 7], [181, 20, 11], [168, 22, 6], [166, 34, 9], [156, 37, 6.5], [157, 49, 11], [143, 51, 7], [139, 62, 9], [127, 63, 5.5], [124, 75, 9.5], [114, 80, 5], [116, 92, 7.5], [107, 101, 6]].map(([x, y, r]) => <circle key={x} cx={x} cy={top + y! + dy} r={r! - dy / 2} />)}
          </g>
        ))}
        <g fill="#fff">
          {[[214, -12, 3], [203, -17, 2.2], [190, -9, 2.8], [222, -3, 2], [180, 4, 2.2], [196, -27, 1.7], [212, -26, 1.5], [168, 13, 1.8], [226, -18, 1.4]].map(([x, y, s]) => <circle key={x} cx={x} cy={top + y!} r={s} />)}
        </g>
      </g>
      <path d={`${ripple(10, top + 50, 54, 2.4)}${ripple(40, top + 72, 60, 2.4)}`} stroke="#fff" strokeWidth="2.4" fill="none" opacity=".55" strokeLinecap="round" />
    </g>
  );
};

// ---- sea cave ------------------------------------------------------------------------------------------------------

const CAVE_ROCK = '#232c44';

const caveFar: Layer = ({ dest, fine }) => {
  const { accent } = dest.palette;
  return (
    <g>
      <rect x="-10" y="-10" width="380" height="270" fill={mix(CAVE_ROCK, '#3a4668', 0.4)} />
      {/* the door, with the last of the light in it */}
      <path d="M112 182C104 130 122 74 178 70C236 68 262 122 252 182Z" fill="#f3d9b4" />
      <path d="M112 182C104 130 122 74 178 70C236 68 262 122 252 182Z" fill={accent} opacity=".34" />
      <circle cx="196" cy="116" r="13" fill="#fff6dc" />
      <path d="M112 182C110 168 111 156 114 146C142 138 160 150 186 146C214 142 236 150 253 158L252 182Z" fill="#5b8f9d" />
      {fine && <path d="M112 172C130 150 146 152 158 164L168 182H112Z" fill="#46627a" />}
    </g>
  );
};

const caveFeature: Layer = ({ dest, top, fine, uid }) => {
  const { accent } = dest.palette;
  const drips = [[86, 66], [238, 62], [304, 56]] as const;
  return (
    <g>
      <defs>
        <linearGradient id={`${uid}-path`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe9c0" stopOpacity=".85" /><stop offset="1" stopColor={accent} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`M150 ${top}L228 ${top}L262 250L118 250Z`} fill={`url(#${uid}-path)`} opacity=".55" />
      <g className="pwk-drift" stroke="#fff3d6" strokeWidth="2.4" fill="none" strokeLinecap="round" opacity=".8">
        <path d={`${ripple(160, top + 10, 52)}${ripple(148, top + 24, 34)}${ripple(186, top + 34, 46)}${ripple(156, top + 50, 40)}`} />
      </g>
      {/* rock all round */}
      <path fillRule="evenodd" fill={CAVE_ROCK} d={`M-10-10H370V250H-10ZM70 260C54 214 60 200 84 ${top + 8}C92 ${top - 4} 100 ${top - 6} 106 ${top - 14}C98 118 118 66 178 62C242 60 270 114 262 ${top - 12}C270 ${top - 4} 284 ${top - 2} 296 ${top + 12}C316 206 312 226 300 260Z`} />
      <path d="M-10-10H370V20C340 34 330 20 312 32L304 56L296 34C276 28 262 44 246 34L238 62L230 32C204 24 190 38 172 28L166 48L159 28C136 24 120 40 100 32L90 66L82 34C62 26 40 44 22 34L14 58L6 34L-10 36Z" fill={darken(CAVE_ROCK, 0.3)} />
      {fine && <path d="M40 90C52 110 48 140 34 160M320 96C308 118 316 148 330 166M66 74C74 88 74 104 68 118M296 84C288 98 290 112 296 126" stroke={lighten(CAVE_ROCK, 0.16)} strokeWidth="3" fill="none" strokeLinecap="round" opacity=".7" />}
      <path d={`M106 ${top - 14}C98 118 118 66 178 62C242 60 270 114 262 ${top - 12}`} stroke={mix('#f3d9b4', accent, 0.35)} strokeWidth="2.5" fill="none" opacity=".55" />
      {/* light on the ceiling */}
      <g className="pwk-drift-back" stroke={accent} strokeWidth="2" fill="none" strokeLinecap="round" opacity=".4">
        <path d={`${ripple(118, 46, 50, 3)}${ripple(186, 50, 44, 3)}${ripple(258, 58, 30, 3)}${ripple(48, 60, 30, 3)}`} />
      </g>
      {/* drips and their rings */}
      {drips.map(([x, y], i) => {
        const ringY = top + 22 + i * 10;
        return (
          <g key={x}>
            <path className="pwk-drip" style={{ '--pwk-fall': `${ringY - y - 6}px`, animationDelay: `${-i * 1.7}s` } as CSSProperties} d={`M${x} ${y}c-2.6 4-2.6 7 0 7s2.6-3 0-7Z`} fill={lighten(accent, 0.4)} />
            <g fill="none" stroke={accent} strokeWidth="1.6">
              <ellipse className="pwk-ring" style={{ animationDelay: `${-i * 1.7}s` }} cx={x < 100 ? 104 : x > 280 ? 272 : x} cy={ringY} rx="22" ry="6" opacity=".8" />
              <ellipse cx={x < 100 ? 104 : x > 280 ? 272 : x} cy={ringY} rx="9" ry="2.6" opacity=".55" />
            </g>
          </g>
        );
      })}
      <path d={`M-10 250V206C20 196 44 210 70 214C88 222 92 236 98 250ZM370 250V200C344 194 326 208 306 216C290 226 286 238 280 250Z`} fill={lighten(CAVE_ROCK, 0.1)} />
      {fine && <Sparks seed="grotto" n={12} x0={16} x1={92} y0={204} y1={238} color={accent} size={1.4} />}
      {fine && <Sparks seed="grotto2" n={10} x0={290} x1={350} y0={206} y1={238} color={accent} size={1.4} />}
    </g>
  );
};

// ---- bay -----------------------------------------------------------------------------------------------------------

const bayFar: Layer = ({ dest, fine }) => {
  const { sky, accent } = dest.palette;
  const r = rng('bay-stars');
  return (
    <g>
      <path d="M262 34C250 34 241 43 241 55S250 76 262 76C268 76 273 74 277 70C265 71 256 64 256 53C256 45 260 39 268 35C266 34 264 34 262 34Z" fill="#fbeecb" />
      <g fill="#fff6dc">{Array.from({ length: fine ? 34 : 14 }, (_, i) => <circle key={i} className={i % 4 ? undefined : 'pwk-glim'} cx={r1(r.next() * 360)} cy={r1(r.next() * 104)} r={r1(0.6 + r.next() * 1.1)} opacity={r1(0.4 + r.next() * 0.6)} />)}</g>
      <path d="M-10 172V96C16 84 40 92 62 108C88 112 104 126 130 134L156 172Z" fill={mix(sky, '#3d5670', 0.35)} />
      <path d="M370 172V90C340 82 318 98 298 112C274 116 252 128 226 136L206 172Z" fill={mix(sky, '#3d5670', 0.22)} />
      {fine && <g fill="#ffd98a"><circle cx="38" cy="112" r="1.8" /><circle cx="50" cy="118" r="1.4" /><circle cx="330" cy="112" r="1.7" /></g>}
      {fine && <path d="M120 136H240" stroke={accent} strokeWidth="1.4" opacity=".4" />}
    </g>
  );
};

const bayFeature: Layer = ({ dest, top, fine }) => {
  const { accent, water } = dest.palette;
  return (
    <g>
      <g className="pwk-drift" fill="none" stroke={accent} strokeLinecap="round">
        <path d={`M-10 ${top + 30}C40 ${top + 16} 76 ${top + 44} 122 ${top + 32}S206 ${top + 12} 250 ${top + 30}S330 ${top + 46} 372 ${top + 28}`} strokeWidth="9" opacity=".16" />
        <path d={`M-10 ${top + 30}C40 ${top + 16} 76 ${top + 44} 122 ${top + 32}S206 ${top + 12} 250 ${top + 30}S330 ${top + 46} 372 ${top + 28}`} strokeWidth="2.4" opacity=".75" />
        <path d={`M34 ${top + 72}C80 ${top + 52} 110 ${top + 88} 168 ${top + 74}S262 ${top + 56} 326 ${top + 74}`} strokeWidth="13" opacity=".14" />
        <path d={`M34 ${top + 72}C80 ${top + 52} 110 ${top + 88} 168 ${top + 74}S262 ${top + 56} 326 ${top + 74}`} strokeWidth="3" opacity=".8" />
      </g>
      <Sparks seed="bay" n={fine ? 64 : 24} x0={6} x1={354} y0={top + 10} y1={236} color={accent} size={2.1} />
      <path d="M-10 250V214C12 202 34 208 48 220C66 222 76 236 82 250Z" fill={darken(water, 0.35)} /><path d="M370 250V208C348 200 326 210 314 224C300 228 292 240 288 250Z" fill={darken(water, 0.3)} />
      {fine && <g fill={accent} opacity=".9">{[[20, 217, 2.4], [31, 219, 2], [41, 224, 1.7], [332, 219, 2], [344, 214, 2.4], [355, 213, 2.8]].map(([x, y, s]) => <circle key={x} className="pwk-glim" cx={x} cy={y} r={s} />)}</g>}
    </g>
  );
};

export const SCENES: Record<Habitat, { far: Layer; feature: Layer }> = {
  'home-shallows': { far: homeFar, feature: homeFeature },
  'kelp-forest': { far: forestFar, feature: forestFeature },
  estuary: { far: sloughFar, feature: sloughFeature },
  'sand-flats': { far: flatsFar, feature: flatsFeature },
  pier: { far: pierFar, feature: pierFeature },
  reef: { far: reefFar, feature: reefFeature },
  'sea-cave': { far: caveFar, feature: caveFeature },
  bay: { far: bayFar, feature: bayFeature },
};

