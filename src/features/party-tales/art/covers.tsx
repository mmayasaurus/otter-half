// Six covers, drawn for the shelf and the first page of each tale. Decoration only: the title is always real text.
import { useId } from 'react';
import type { JSX, ReactNode } from 'react';
import type { CoverId } from '../types';

function Sky({ id, top, bottom }: { id: string; top: string; bottom: string }): JSX.Element {
  return (
    <>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={top} /><stop offset="1" stopColor={bottom} /></linearGradient></defs>
      <rect width="320" height="180" fill={`url(#${id})`} />
    </>
  );
}

const STARS: readonly [number, number, number][] = [[24, 26, 1.4], [58, 14, 1], [88, 40, 1.6], [122, 20, 1.1], [262, 18, 1.5], [296, 44, 1.1], [240, 50, 1], [306, 88, 1.4]];

/** A jar that glows a little, on a shelf by a moonlit window, and small wet footprints going the other way. */
function Marmalade({ id }: { id: string }): JSX.Element {
  return (
    <>
      <Sky id={id} top="#1b2a4a" bottom="#31456f" />
      <rect x="196" y="16" width="100" height="92" rx="6" fill="#0f1c38" stroke="#6a5340" strokeWidth="7" />
      <circle cx="262" cy="46" r="17" fill="#f7e7b4" /><circle cx="255" cy="41" r="14.5" fill="#0f1c38" />
      {STARS.slice(4, 7).map(([x, y, r]) => <circle key={x} cx={x - 34} cy={y + 24} r={r} fill="#f7e7b4" />)}
      <path d="M246 16v92M196 62h100" stroke="#6a5340" strokeWidth="5" />
      <path d="M0 130h320v13H0z" fill="#8a5f3c" /><path d="M0 143h320v5H0z" fill="#5f3f27" /><path d="M0 148h320v32H0z" fill="#22335a" />
      <ellipse cx="106" cy="92" rx="66" ry="54" fill="#f39a2d" opacity=".2" /><ellipse cx="106" cy="94" rx="48" ry="42" fill="#f39a2d" opacity=".22" />
      <path d="M78 66h56c7 4 10 10 10 18v36c0 6-4 10-10 10H78c-6 0-10-4-10-10V84c0-8 3-14 10-18z" fill="#f08c1e" />
      <path d="M74 88c10 5 20-4 31 1s22 4 33-2v32c0 4-3 7-7 7H81c-4 0-7-3-7-7z" fill="#d96a10" />
      <path d="M86 104c6-7 13-7 17 0M112 112c5-7 12-7 16 0M98 120c4-5 9-5 13 0" stroke="#ffd27a" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M74 52h64l5 15H69z" fill="#c6413c" /><path d="M82 52l-3 15M98 52l-1 15M114 52l1 15M130 52l3 15M71 60h70" stroke="#f4d9c8" strokeWidth="2.4" />
      <rect x="84" y="80" width="44" height="21" rx="3" fill="#fdf3da" /><path d="M91 88h30M96 94h20" stroke="#8a5f3c" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M76 78v34" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" opacity=".55" />
      <path d="M160 128c4-8 14-8 18 0z" fill="#f6b04a" /><path d="M163 127l6-6 5 6" stroke="#fdf3da" strokeWidth="1.6" fill="none" />
      <g fill="#f3a340" opacity=".9">{[[196, 166], [222, 158], [248, 167], [274, 159], [300, 168]].map(([x, y], i) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${i % 2 ? 74 : 106})`}><ellipse rx="3.6" ry="5.6" />
          {[-3.4, -1.2, 1.2, 3.4].map((d) => <circle key={d} cx={d} cy="-7.4" r="1.2" />)}</g>
      ))}</g>
    </>
  );
}

/** The gull, the hat, and nobody at all disputing it. */
function Gull({ id }: { id: string }): JSX.Element {
  return (
    <>
      <Sky id={id} top="#8fd0e6" bottom="#e9f5ee" />
      <circle cx="52" cy="38" r="18" fill="#ffe08a" />
      <path d="M210 40c6-10 22-10 27 0 12-4 20 5 16 13h-56c-6-7 2-16 13-13z" fill="#fff" opacity=".9" />
      <path d="M0 116c40-9 80 9 120 0s80 9 120 0 60 5 80 0v64H0z" fill="#3a93b0" />
      <path d="M0 138c40-8 80 8 120 0s80 8 120 0 60 5 80 0v42H0z" fill="#2b7793" />
      <path d="M178 146h142v11H178z" fill="#8c6646" /><path d="M200 157h12v23h-12zM248 157h12v23h-12zM296 157h12v23h-12z" fill="#6a4a32" />
      <path d="M116 122h34v58h-34z" fill="#8c6646" /><path d="M112 114h42v12h-42z" fill="#a57b56" /><path d="M116 142h34" stroke="#6a4a32" strokeWidth="3" />
      <path d="M122 112l-3 6M142 112l3 6" stroke="#f0912c" strokeWidth="4.4" strokeLinecap="round" />
      <path d="M92 84c4-24 24-32 46-30 26 2 38 16 60 22-10 20-34 38-62 38-26 0-46-10-44-30z" fill="#fff" />
      <path d="M118 80c18-10 48-4 80-4-14 20-34 30-54 28-16-2-26-12-26-24z" fill="#a9bbc6" /><path d="M172 84l30-9-10 14z" fill="#3b4a57" />
      <circle cx="112" cy="56" r="25" fill="#fff" /><path d="M90 60l-26 5c-1 6 10 10 26 6z" fill="#f0912c" />
      <path d="M62 66l-9 13 6 2 9-13z" fill="#ffd36b" stroke="#d89d34" strokeWidth="1.4" />
      <circle cx="102" cy="54" r="3.8" fill="#26333d" /><path d="M94 46l12 3" stroke="#26333d" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M84 40c4-3 52-10 58 0l-3 6c-18-5-36-3-53 2z" fill="#16243c" /><path d="M86 38c-6-16 8-26 26-26 20 0 32 8 28 24-18-5-36-4-54 2z" fill="#24395e" />
      <path d="M86 37c18-6 36-7 54-2" stroke="#e8c15a" strokeWidth="4" fill="none" /><circle cx="110" cy="24" r="6.4" fill="#e8c15a" /><path d="M110 20v8M107 26h6" stroke="#24395e" strokeWidth="1.6" />
    </>
  );
}

/** Ten past four. Still. */
function Cafe({ id }: { id: string }): JSX.Element {
  return (
    <>
      <Sky id={id} top="#f1c9a0" bottom="#f8e4c8" />
      <path d="M0 126h320v54H0z" fill="#a9674a" /><path d="M0 126h320v5H0z" fill="#8a4f38" />
      <rect x="18" y="22" width="80" height="76" rx="40" fill="#bfe0e2" stroke="#8a4f38" strokeWidth="6" />
      <path d="M58 22v76M20 62h76" stroke="#8a4f38" strokeWidth="4" /><path d="M26 82c12-8 20-2 32-6s22-4 32 2" stroke="#7bb6bb" strokeWidth="5" fill="none" />
      <circle cx="160" cy="58" r="41" fill="#7a4632" /><circle cx="160" cy="58" r="34" fill="#fffaf0" />
      {Array.from({ length: 12 }, (_, i) => <path key={i} d="M160 28v5" stroke="#7a4632" strokeWidth={i % 3 ? 2 : 3.6} transform={`rotate(${i * 30} 160 58)`} />)}
      <path d="M160 58v-18" stroke="#33251f" strokeWidth="5" strokeLinecap="round" transform="rotate(125 160 58)" />
      <path d="M160 58v-26" stroke="#33251f" strokeWidth="3.4" strokeLinecap="round" transform="rotate(60 160 58)" /><circle cx="160" cy="58" r="4" fill="#c4473d" />
      <g opacity=".3" stroke="#c4473d" strokeWidth="2" fill="none"><path d="M112 40a51 51 0 0 1 14-20M208 76a51 51 0 0 1-14 20" /><path d="M104 44a58 58 0 0 1 12-24M216 72a58 58 0 0 1-12 24" /></g>
      <path d="M230 0v32" stroke="#7a4632" strokeWidth="3" /><path d="M208 52c0-13 9-22 22-22s22 9 22 22z" fill="#c4473d" /><ellipse cx="230" cy="54" rx="9" ry="4" fill="#ffe9a8" />
      <path d="M204 56h52l26 80H178z" fill="#ffe9a8" opacity=".28" />
      <ellipse cx="160" cy="146" rx="96" ry="17" fill="#fdf3e3" /><ellipse cx="160" cy="150" rx="96" ry="17" fill="#e2c4a4" /><ellipse cx="160" cy="145" rx="96" ry="16" fill="#fdf3e3" />
      {[108, 196].map((x) => (
        <g key={x}><ellipse cx={x + 12} cy="146" rx="23" ry="5" fill="#d9b796" /><path d={`M${x} 122h24c0 14-3 22-12 22s-12-8-12-22z`} fill="#4c8f95" /><path d={`M${x + 24} 126c9-1 9 12-2 11`} stroke="#4c8f95" strokeWidth="3.6" fill="none" />
          <ellipse cx={x + 12} cy="122" rx="12" ry="3.4" fill="#5b3526" /><path d={`M${x + 8} 114c-4-5 4-8 0-14M${x + 16} 113c-4-5 4-8 0-13`} stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" opacity=".85" /></g>
      ))}
      <path d="M150 148l5-19h12l5 19z" fill="#fff" stroke="#d9b796" strokeWidth="1.5" /><path d="M160 133l-4 8h9M163 137v8" stroke="#c4473d" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

/** A landlord with an oven glove and no oven training. */
function Ghost({ id }: { id: string }): JSX.Element {
  return (
    <>
      <Sky id={id} top="#5c5480" bottom="#8d7ba6" />
      <path d="M0 0h320v128H0z" fill="none" /><g stroke="#a797bd" strokeWidth="1.6" opacity=".4">{[40, 80, 120, 160, 200, 240, 280].map((x) => <path key={x} d={`M${x} 0v128`} />)}</g>
      <path d="M0 128h320v52H0z" fill="#4a3d63" />
      <rect x="22" y="22" width="66" height="110" rx="5" fill="#2f8080" /><rect x="22" y="22" width="66" height="110" rx="5" fill="none" stroke="#3a2f4d" strokeWidth="5" />
      <path d="M33 34h44v26H33zM33 94h44v28H33z" fill="none" stroke="#256868" strokeWidth="3" /><circle cx="78" cy="80" r="3.6" fill="#f0c65a" />
      <text x="55" y="86" textAnchor="middle" fontFamily="Fraunces, serif" fontWeight="700" fontSize="24" fill="#f0c65a">9</text>
      <path d="M212 104h96v28h-96z" fill="#d8cce2" /><path d="M206 98h108v9H206z" fill="#f1e8f5" />{[228, 252, 276, 298].map((x) => <circle key={x} cx={x} cy="118" r="5" fill="#5c5480" />)}
      <path d="M236 98c-4-14 4-16 1-28M252 96c5-12-4-18 1-30" stroke="#cfe07a" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".7" />
      <path d="M222 80h48v14c0 5-3 8-8 8h-32c-5 0-8-3-8-8z" fill="#3a2f4d" /><path d="M222 86h-22" stroke="#3a2f4d" strokeWidth="6" strokeLinecap="round" /><path d="M224 80c6-7 12 2 20-3s14-3 22 3z" fill="#cfe07a" />
      <ellipse cx="148" cy="156" rx="38" ry="6" fill="#33294a" opacity=".5" />
      <path d="M108 142c-4-34-6-104 40-108 44 0 46 66 42 106-7 9-13 8-20 0-7 10-14 10-21 0-7 10-14 10-21 0-6 8-13 10-20 2z" fill="#fbf7ff" />
      <path d="M172 80c12 0 18 2 26 6l-4 12c-8-3-16-4-24-2z" fill="#fbf7ff" /><path d="M192 74c12-5 22 2 20 13s-14 14-22 8z" fill="#d9574c" /><path d="M194 76l-4 18" stroke="#f7d9c9" strokeWidth="4" /><path d="M200 78c-2-7 5-9 7-3" fill="#d9574c" />
      <ellipse cx="136" cy="70" rx="5" ry="7" fill="#33294a" /><ellipse cx="160" cy="70" rx="5" ry="7" fill="#33294a" /><path d="M141 86c4 5 10 5 14 0" stroke="#33294a" strokeWidth="3.4" fill="none" strokeLinecap="round" />
      <circle cx="126" cy="82" r="5" fill="#f5b8c4" opacity=".8" /><circle cx="170" cy="82" r="5" fill="#f5b8c4" opacity=".8" />
      <path d="M122 34c2-20 14-22 24-20 14-6 28 0 26 18-15-3-34-3-50 2z" fill="#fff" stroke="#dcd0e8" strokeWidth="2" />
    </>
  );
}

/** Grandmother's sock, behind glass. Two pairs of ears, in front of it. */
function Sock({ id }: { id: string }): JSX.Element {
  const ear = (x: number): ReactNode => (
    <g key={x} transform={`translate(${x} 0)`} fill="#2a1a2a">
      <circle cx="-17" cy="152" r="7" /><circle cx="17" cy="152" r="7" /><path d="M-27 180c0-24 10-34 27-34s27 10 27 34z" />
    </g>
  );
  return (
    <>
      <Sky id={id} top="#45203a" bottom="#6d2f4f" />
      <path d="M160-6L92 128h136z" fill="#ffe6a6" opacity=".22" /><path d="M160-6l-44 134h88z" fill="#ffe6a6" opacity=".25" />
      <path d="M0 0h34c0 50-8 92-34 116zM320 0h-34c0 50 8 92 34 116z" fill="#8f2440" /><path d="M12 0c0 40-2 70-12 92M308 0c0 40 2 70 12 92" stroke="#6a1730" strokeWidth="4" fill="none" />
      <path d="M96 128h128l8 52H88z" fill="#d8bd94" /><path d="M88 120h144v12H88z" fill="#ecd6b2" /><rect x="138" y="142" width="44" height="16" rx="2" fill="#e8b84a" /><path d="M146 148h28M150 153h20" stroke="#8c6420" strokeWidth="2" strokeLinecap="round" />
      <path d="M118 120c2-13 14-14 42-14s40 1 42 14z" fill="#7c3aa0" /><path d="M126 112c22 5 46 5 68 0" stroke="#9b5cc0" strokeWidth="3" fill="none" />
      <g transform="translate(6 -2)">
        <path d="M142 34h28v36c0 7 3 11 11 15l10 5c10 5 9 19-3 20h-18c-18 0-28-9-28-26z" fill="#2f9c95" />
        <path d="M142 46h28v8h-28zM142 62h28v8h-28z" fill="#ffd66b" /><path d="M140 32h32v9h-32z" fill="#f2efe4" /><path d="M187 89c9 5 9 19-3 21h-8c-3-8 2-18 11-21z" fill="#ef7f5a" /><path d="M143 83c8-1 15 6 14 23-9-4-14-11-14-23z" fill="#ef7f5a" />
      </g>
      <path d="M108 24h104v96H108z" fill="#d6f3ff" opacity=".16" stroke="#e8f9ff" strokeWidth="3" /><path d="M118 32v52M126 32v22" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" opacity=".7" />
      {ear(70)}{ear(252)}
      <g fill="#ffe6a6"><circle cx="62" cy="163" r="2.6" /><circle cx="79" cy="163" r="2.6" /><circle cx="243" cy="163" r="2.6" /><circle cx="260" cy="163" r="2.6" /></g>
    </>
  );
}

/** The van, the long way round, and a sign that ought to know. */
function Van({ id }: { id: string }): JSX.Element {
  return (
    <>
      <Sky id={id} top="#f6a45c" bottom="#fbd9a0" />
      <circle cx="206" cy="86" r="32" fill="#fff0c2" /><circle cx="206" cy="86" r="46" fill="#fff0c2" opacity=".3" />
      <path d="M0 104c30-26 52-28 84-6 26-30 62-28 88 0 34-20 60-18 86 2 24-14 44-12 62 0v30H0z" fill="#c3665c" />
      <path d="M0 122c50-20 110-14 160-4s110 6 160-6v68H0z" fill="#7d9a5a" />
      <path d="M0 150c80-12 220-14 320-6v36H0z" fill="#574a56" /><path d="M8 166l34-3M66 161l36-2M126 158l38-1M190 157l38 1M252 159l40 2" stroke="#fbe3a6" strokeWidth="4" strokeLinecap="round" />
      <path d="M266 62h6v86h-6z" fill="#6b4a38" /><path d="M232 36h76l9 15-9 15h-76z" fill="#fff7e2" stroke="#6b4a38" strokeWidth="3.4" strokeLinejoin="round" transform="rotate(-4 270 50)" />
      <g transform="translate(258 52)"><ellipse cy="7" rx="17" ry="4.6" fill="#c07a30" /><ellipse cy="3" rx="17" ry="4.6" fill="#e6a44c" /><ellipse cy="-1" rx="17" ry="4.6" fill="#c07a30" /><ellipse cy="-4.4" rx="17" ry="4.6" fill="#f0bb66" /><path d="M-5-8h9l1 6h-11z" fill="#ffe88a" /></g>
      <path d="M288 48h10m-4-4l5 4-5 4" stroke="#c4473d" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <g transform="translate(-4 2)">
        <path d="M44 146V92c0-10 6-16 16-16h82c12 0 19 6 24 18l9 22c3 3 5 6 5 12v18z" fill="#3e9aa0" /><path d="M44 120h134c2 3 2 5 2 8v18H44z" fill="#fff2d8" />
        <path d="M54 88h28v24H54zM90 88h28v24H90zM126 88h16c8 0 12 3 15 10l6 14h-37z" fill="#cfeef0" /><path d="M58 92l8 0-8 14zM94 92h8l-8 14zM130 92h7l-7 14z" fill="#fff" opacity=".8" />
        <path d="M60 76V64h54v12M60 64c14-8 40-8 54 0" fill="#c98a4a" stroke="#8a5a34" strokeWidth="3" /><path d="M76 60v16M98 60v16" stroke="#8a5a34" strokeWidth="3" />
        <circle cx="78" cy="148" r="15" fill="#2d2530" /><circle cx="78" cy="148" r="6" fill="#d9d2c6" /><circle cx="150" cy="148" r="15" fill="#2d2530" /><circle cx="150" cy="148" r="6" fill="#d9d2c6" />
        <circle cx="175" cy="128" r="4.6" fill="#ffe88a" /><path d="M36 140h-14M34 130H12" stroke="#fff7e2" strokeWidth="3.4" strokeLinecap="round" opacity=".8" />
      </g>
    </>
  );
}

const ART: Record<CoverId, (p: { id: string }) => JSX.Element> = { marmalade: Marmalade, gull: Gull, cafe: Cafe, ghost: Ghost, sock: Sock, van: Van };

/** Where the eye goes, across the 320 of a cover: a thumbnail keeps this in the middle. */
const FOCUS: Record<CoverId, number> = { marmalade: 106, gull: 102, cafe: 160, ghost: 166, sock: 160, van: 118 };

export function Cover({ cover, thumb = false, className = '' }: { cover: CoverId; thumb?: boolean; className?: string }): JSX.Element {
  const Art = ART[cover];
  const id = useId();
  return (
    <svg viewBox={thumb ? `${FOCUS[cover] - 90} 0 180 180` : '0 0 320 180'} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" className={`block dark:brightness-90 ${className}`}>
      <Art id={`cover-${id.replace(/[^\w-]/g, '')}`} />
    </svg>
  );
}
