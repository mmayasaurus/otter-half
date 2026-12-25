// The twelve v1 stickers (spec 6.3). viewBox 0 0 96 96, 3 px round strokes, flat fills from theme tokens
// (the classes are in ui/kit.css), no words in the art. The label is the accessible name.
import type { ReactElement } from 'react';
import '../ui/kit.css';
import { STICKERS } from '../content/stickers';

type Eyes = 'open' | 'shut' | 'laugh';

/** The otter's head: ears, face, muzzle, nose. */
function Head({ x, y, s = 1, tilt = 0, eyes = 'open', mouth = 'M-4 7q4 4 8 0' }: { x: number; y: number; s?: number; tilt?: number; eyes?: Eyes; mouth?: string }) {
  const eye = { open: null, shut: 'M-12-3q3 3 6 0M6-3q3 3 6 0', laugh: 'M-12-1.5q3-4 6 0M6-1.5q3-4 6 0' }[eyes];
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${s})`}>
      <path className="fur" d="M-17-3q-5-8 2-9q4 0 4 5M17-3q5-8-2-9q-4 0-4 5" />
      <path className="fur" d="M0-15.5C12-15.5 19-8 19 1C19 10 11 15.5 0 15.5S-19 10-19 1C-19-8-12-15.5 0-15.5z" />
      <g className="face">
        <path className="belly flat" d="M0 0C4-3 13 0 13 7C13 12.5 6 14 0 14S-13 12.5-13 7C-13 0-4-3 0 0z" />
        {eye ? <path className="thin" d={eye} /> : <path className="ink" d="M-11.5-3a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0-4.6 0M6.9-3a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0-4.6 0" />}
        <path className="ink" d="M-4 .5Q0-2 4 .5Q3 4 0 4.5Q-3 4-4 .5z" />
        <path className="thin" d={mouth} />
      </g>
      <path style={{ strokeWidth: 1.5 }} d="M-12 5l-10-1.5M-12 8l-9 2.5M12 5l10-1.5M12 8l9 2.5" />
    </g>
  );
}

const Water = ({ y = 70 }: { y?: number }) => (
  <path className="sea" d={`M6 ${y}q7-6 14 0t14 0t14 0t14 0t14 0t14 0v${84 - y}q-42 12-84 0z`} />
);

const ART: Record<string, () => ReactElement> = {
  'paws-linked': () => (
    <>
      <path className="fur" d="M9 62q0-20 16-20t17 20zM54 62q0-20 17-20t16 20z" />
      <path className="belly flat" d="M17 60q1-13 8-13t9 13zM62 60q1-13 9-13t8 13z" />
      <Head x={25} y={32} s={0.94} eyes="shut" />
      <Head x={71} y={32} s={0.94} eyes="shut" />
      <path d="M35 50q7-1 13 5q6-6 13-5" />
      <circle className="fur" cx="45" cy="55" r="4.5" />
      <circle className="fur" cx="51.5" cy="55" r="4.5" />
      <Water y={66} />
      <path className="blush thin" d="M48 22c-4-4-8 1-4 4.5l4 3.5l4-3.5c4-3.5 0-8.5-4-4.5z" />
    </>
  ),
  'otter-wave': () => (
    <>
      <path className="fur" d="M27 78q-4-30 19-31q22 1 20 31z" />
      <path className="belly flat" d="M35 77q-1-22 12-22t11 22z" />
      <path className="fur" d="M61 56q12-6 15-20q8-3 9 4q-2 17-19 26z" />
      <path className="thin" d="M82 25l3-5M89 31l5-3M75 27l-1-6" />
      <Head x={43} y={35} mouth="M-5 6q5 8 10 0z" />
      <Water />
      <path className="thin" d="M14 60q-2-6 2-10M22 62q-1-4 1-7" />
    </>
  ),
  'kelp-heart': () => (
    <>
      <path className="kelp" d="M48 86C38 70 12 58 12 36C12 18 36 12 48 32C60 12 84 18 84 36C84 58 58 70 48 86z" />
      <path className="kelp" d="M48 32q-2-12-12-20q12-2 17 10M84 36q8-2 8-10q-9 0-11 4M12 36q-8-2-8-10q9 0 11 4M27 66q-9 3-13-2q6-6 10-4" />
      <path className="thin" d="M48 74C42 62 24 54 24 38q1-9 9-10M48 74C54 62 72 54 72 38" />
      <circle className="gold" cx="34" cy="42" r="4" />
      <circle className="gold" cx="62" cy="40" r="4" />
      <circle className="gold" cx="48" cy="55" r="4" />
    </>
  ),
  'clam-yes': () => (
    <>
      <path className="pearl" d="M14 50Q12 14 48 12T82 50Q48 38 14 50z" />
      <path className="thin" d="M48 14v28M33 17l-3 28M63 17l3 28M21 28l-3 18M75 28l3 18" />
      <path className="blush" d="M16 54q32-14 64 0q-10 10-32 10t-32-10z" />
      <path className="pearl" d="M12 54q36 18 72 0q0 30-36 30t-36-30z" />
      <path className="thin" d="M48 66v16M32 65l4 15M64 65l-4 15" />
      <path className="gold" d="M48 32l5 11l11 5l-11 5l-5 11l-5-11l-11-5l11-5z" />
      <path className="thin" d="M8 22l4 3M88 22l-4 3M4 38h5M92 38h-5" />
    </>
  ),
  'sleepy-float': () => (
    <>
      <path className="gold" d="M80 10a13 13 0 1 0 8 21a11 11 0 0 1-8-21z" />
      <path className="thin" d="M44 12h7l-7 8h7M56 26h5l-5 6h5" />
      <path className="fur" d="M40 66q4-16 26-13q18 2 23 13z" />
      <path className="belly flat" d="M50 64q6-8 17-6q9 2 12 6z" />
      <path className="kelp" d="M52 50q8 7 3 18h8q5-10-1-17zM70 52q7 6 4 16h7q3-8-3-14z" />
      <Head x={28} y={48} tilt={-10} eyes="shut" mouth="M-2 8q2 2 4 0" />
      <Water y={66} />
    </>
  ),
  'snack-time': () => (
    <>
      <path className="fur" d="M36 68q2-22 26-22t28 22z" />
      <path className="belly flat" d="M45 66q3-13 17-13t18 13z" />
      <Head x={25} y={46} tilt={-6} mouth="M-4 6q4 6 8 0z" />
      <path className="thin" d="M61 47C42 40 44 18 56 20Q62 21 62 28Q62 21 68 20C80 18 82 40 63 47M61 47Q70 40 74 30M63 47Q54 40 50 30" style={{ strokeWidth: 9 }} />
      <path style={{ stroke: 'color-mix(in oklab, var(--oh-shell) 40%, var(--oh-shell-soft))', strokeWidth: 4 }} d="M61 47C42 40 44 18 56 20Q62 21 62 28Q62 21 68 20C80 18 82 40 63 47M61 47Q70 40 74 30M63 47Q54 40 50 30" />
      <Water y={68} />
      <path className="thin" d="M86 20l3-5M90 28l5-1" />
    </>
  ),
  'proud-star': () => (
    <>
      <path className="coral" d="M48 8q5 0 8 10q3 9 8 10l16 0q9 1 7 8q-2 5-11 11q-7 5-6 11l5 15q2 9-5 10q-5 1-13-6q-9-7-18 0q-8 7-13 6q-7-1-5-10l5-15q1-6-6-11q-9-6-11-11q-2-7 7-8l16 0q5-1 8-10q3-10 8-10z" />
      <path className="thin" d="M36 38q3-4 6 0M54 38q3-4 6 0M42 45q6 6 12 0" />
      <path className="pearl" d="M42 66l-7 20l8-3l5 8l3-22zM54 66l7 20l-8-3l-5 8l-3-22z" />
      <circle className="gold" cx="48" cy="63" r="10" />
      <path className="ink" d="M48 56.5l2 4.3l4.7.6l-3.5 3.2l.9 4.7l-4.1-2.3l-4.1 2.3l.9-4.7l-3.5-3.2l4.7-.6z" />
    </>
  ),
  'rain-kelp': () => (
    <>
      <path className="fur" d="M25 80q-1-28 21-28t21 28z" />
      <path className="belly flat" d="M34 79q0-19 12-19t12 19z" />
      <Head x={44} y={46} mouth="M-4 9q4-3 8 0" />
      <path d="M72 80V22" />
      <path className="fur" d="M62 62q6-3 12-2q4 4 0 7q-7 2-13 2z" />
      <path className="kelp" d="M10 28Q30 2 66 8q22 4 26 24q-9-7-17-3q-8-6-17-2q-9-6-18-1q-8-5-15 0q-7-3-15 2z" />
      <path className="thin" d="M66 9q-10 6-11 17M66 9q8 8 8 19" />
      <path className="thin" d="M14 42l-3 8M10 62l-3 8M86 44l-3 8M90 62l-3 8M20 56l-2 5" />
    </>
  ),
  'on-my-way': () => (
    <>
      <path className="fur" d="M28 62q-2-24 16-25t20 25z" />
      <path className="belly flat" d="M36 61q0-17 10-17t11 17z" />
      <Head x={47} y={28} tilt={6} mouth="M-4 6q4 6 8 0z" />
      <path d="M78 26L58 76" />
      <path className="gold" d="M59 70q8 1 7 9q-4 9-10 8q-6-3-3-10z" />
      <path className="fur" d="M57 48q8-2 12-7q6 0 5 5q-6 8-15 10z" />
      <path className="gold" d="M12 58h62q10 0 10 8t-10 8H16q-8 0-8-8t6-8" />
      <ellipse className="belly" cx="76" cy="66" rx="6" ry="8" />
      <path className="thin" d="M18 66h16M42 69h12M4 40h12M2 50h9M9 30h8" />
      <Water y={76} />
    </>
  ),
  'sorry-pebble': () => (
    <>
      <path className="fur" d="M20 84q-4-34 24-35q28 1 24 35z" />
      <path className="belly flat" d="M31 83q-2-25 13-25t13 25z" />
      <Head x={43} y={36} tilt={-6} mouth="M-3 8q3-2 6 0" />
      <path className="thin" d="M30 24l7-2M50 21l6 4" />
      <path className="fur" d="M60 58q8 6 18 5q5 4 0 8q-12 3-24-2zM30 62q12 12 26 10q5 3 1 7q-18 4-31-8z" />
      <path className="pearl" d="M66 60q1-13 13-12q13 1 11 11q-2 8-13 8q-10 0-11-7z" />
      <path className="thin" d="M74 56q2-3 6-3" />
      <path className="blush thin" d="M76 30c-4-4-8 1-4 4.5l4 3.5l4-3.5c4-3.5 0-8.5-4-4.5z" />
    </>
  ),
  'ha-bubbles': () => (
    <>
      <path className="fur" d="M22 78q-3-28 25-29q28 1 25 29z" />
      <path className="belly flat" d="M33 77q-1-20 14-20t14 20z" />
      <path className="fur" d="M28 60q4 12 15 11q5 3 0 6q-15 2-22-9zM66 60q-4 12-15 11q-5 3 0 6q15 2 22-9z" />
      <Head x={47} y={38} s={1.15} eyes="laugh" mouth="M-6 5q6 3 12 0q-1 9-6 9t-6-9z" />
      <circle className="sea" cx="80" cy="30" r="7" />
      <circle className="sea" cx="72" cy="13" r="4.5" />
      <circle className="sea" cx="15" cy="24" r="5.5" />
      <circle className="sea" cx="26" cy="9" r="3.5" />
      <path className="thin" d="M78 28q1-2 3-2M14 22q1-1 2-1" />
      <Water y={74} />
    </>
  ),
  'thank-glass': () => (
    <>
      <path className="sea" d="M26 30Q34 14 52 16Q74 18 80 40Q84 62 66 74Q46 84 26 72Q12 58 26 30z" />
      <path className="foam flat" d="M34 34q6-9 17-9q5 1 1 5q-9 1-13 8q-5 3-5-4z" />
      <path className="thin" d="M50 66q14 0 19-14M40 64l2 1" />
      <path className="gold" d="M80 6l3.5 8l8 3.5l-8 3.5l-3.5 8l-3.5-8l-8-3.5l8-3.5z" />
      <path className="blush thin" d="M47 42c-6-6-12 1.5-6 7l7 6l6.5-6c6-5.5-1.5-13-7.5-7z" />
      <path className="thin" d="M12 26l-6-3M18 16l-4-5M10 80h12M30 88h34M74 82h10" />
    </>
  ),
};

const LABELS = new Map(STICKERS.map((s) => [s.id, s.label]));
export const DRAWN_STICKERS = Object.keys(ART);

/** One sticker. An unknown id (from a newer version) shows a small otter instead of nothing. */
export function Sticker({ id, size = 96 }: { id: string; size?: number }): ReactElement {
  const label = LABELS.get(id) ?? 'Sticker';
  const draw = Object.hasOwn(ART, id) ? ART[id] : undefined;
  if (!draw) {
    return (
      <span role="img" aria-label={label} className="inline-grid place-items-center leading-none" style={{ width: size, height: size, fontSize: size * 0.6 }}>
        🦦
      </span>
    );
  }
  return (
    <svg className="uck-art" viewBox="0 0 96 96" width={size} height={size} role="img" aria-label={label}>
      {draw()}
    </svg>
  );
}
