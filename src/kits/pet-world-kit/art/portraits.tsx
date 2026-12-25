// The sixteen neighbours, each a body, one limb that can wave round its pivot, and a place for a small gift.
// Drawn in a 100 x 100 box, standing on y = 92.
import type { ReactElement } from 'react';
import { rng } from '../seeded';
import { blob, darken, leaf, lighten, mix, r1 } from './paint';

export interface Portrait {
  body: ReactElement;
  limb: ReactElement;
  /** drawn over the limb */
  front?: ReactElement;
  pivot: [x: number, y: number];
  gift: [x: number, y: number];
  /** degrees; default -15 */
  turn?: number;
}

const INK = '#2c2a35';

function Eye({ x, y, r = 2.6, look = 0 }: { x: number; y: number; r?: number; look?: number }): ReactElement {
  return <g><circle cx={x} cy={y} r={r} fill={INK} /><circle cx={r1(x + r * 0.32 + look)} cy={r1(y - r * 0.36)} r={r1(r * 0.36)} fill="#fff" /></g>;
}
/** A big eye with a white: for anyone who stares. */
function Goggle({ x, y, r, look = 0, ring }: { x: number; y: number; r: number; look?: number; ring?: string }): ReactElement {
  return <g><circle cx={x} cy={y} r={r} fill="#fffdf4" stroke={ring} strokeWidth={ring ? 1.4 : 0} /><Eye x={x + look} y={y} r={r1(r * 0.56)} /></g>;
}
const Sleepy = ({ x, y, w = 6 }: { x: number; y: number; w?: number }): ReactElement => (
  <path d={`M${x - w / 2} ${y}q${w / 2} ${w * 0.55} ${w} 0`} stroke={INK} strokeWidth="1.8" fill="none" strokeLinecap="round" />
);
const Smile = ({ x, y, w = 6, color = INK }: { x: number; y: number; w?: number; color?: string }): ReactElement => (
  <path d={`M${x - w / 2} ${y}q${w / 2} ${w * 0.6} ${w} 0`} stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" />
);
const Blush = ({ x, y, r = 3.2 }: { x: number; y: number; r?: number }): ReactElement => <ellipse cx={x} cy={y} rx={r} ry={r * 0.62} fill="#f08a80" opacity=".5" />;

const seal = '#95a0ab';
const bramble: Portrait = {
  body: (
    <g>
      <path d="M12 86C10 74 20 70 26 76C30 58 40 48 54 48C78 48 90 70 88 90C66 95 30 95 12 86Z" fill={seal} />
      <path d="M12 86C4 82 2 74 7 70C11 72 14 75 17 76C16 70 18 67 22 66C26 72 26 78 24 83Z" fill={darken(seal, 0.18)} />
      <path d="M38 91C38 74 46 66 58 66C72 66 82 78 84 91C70 94 52 94 38 91Z" fill={lighten(seal, 0.45)} />
      <circle cx="60" cy="40" r="23" fill={seal} />
      <g fill={darken(seal, 0.24)} opacity=".6"><circle cx="48" cy="25" r="2.2" /><circle cx="56" cy="21" r="1.7" /><circle cx="69" cy="22" r="2.4" /><circle cx="77" cy="30" r="1.8" /><circle cx="34" cy="62" r="2.6" /><circle cx="28" cy="74" r="2.1" /><circle cx="42" cy="58" r="1.8" /><circle cx="86" cy="72" r="1.8" /></g>
      <Sleepy x={51} y={37} w={7} /><Sleepy x={70} y={37} w={7} />
      <ellipse cx="55.5" cy="48" rx="7" ry="5.8" fill={lighten(seal, 0.55)} /><ellipse cx="66" cy="48" rx="7" ry="5.8" fill={lighten(seal, 0.55)} />
      <path d="M57 43.4H64.6L60.8 47.4Z" fill={INK} strokeLinejoin="round" stroke={INK} strokeWidth="1.6" />
      <path d="M50 48L38 46M50 50.5L39 52M71 48L83 46M71 50.5L82 52" stroke="#fff" strokeWidth="1" strokeLinecap="round" opacity=".9" />
      <Blush x={45.5} y={45} /><Blush x={76} y={45} />
    </g>
  ),
  limb: <path d="M80 68C90 68 97 76 95 86C88 88 78 82 76 74Z" fill={darken(seal, 0.12)} />, pivot: [80, 70], gift: [34, 84],
};

const gari = '#f0802b';
const marigold: Portrait = {
  body: (
    <g>
      <path d="M22 54C12 40 5 38 3 41C8 50 8 62 4 71C7 74 14 70 22 60Z" fill={darken(gari, 0.1)} />
      <path d="M36 34C44 16 66 14 74 30L70 42H38Z" fill={darken(gari, 0.08)} /><path d="M42 74C46 88 62 90 68 78L60 70H46Z" fill={darken(gari, 0.08)} />
      <path d="M18 57C28 34 52 26 72 32C90 37 95 52 90 62C84 78 60 84 42 77C32 73 24 66 18 57Z" fill={gari} />
      <path d="M34 72C48 80 74 78 86 66C82 78 62 86 44 78C40 76 37 74 34 72Z" fill={lighten(gari, 0.32)} />
      <path d="M46 24L49 36M55 20L56 33M64 21L63 33" stroke={lighten(gari, 0.35)} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M70 33C64 44 64 62 69 74" stroke={darken(gari, 0.14)} strokeWidth="2" fill="none" strokeLinecap="round" />
      <Goggle x={79} y={48} r={5.6} look={0.8} /><path d="M72 40L84 39" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      <path d="M88 60Q84 63 81 61" stroke={INK} strokeWidth="1.7" fill="none" strokeLinecap="round" /><Blush x={76} y={59} />
    </g>
  ),
  limb: (
    <g>
      <path d="M56 58C46 52 38 54 36 60C40 68 50 68 57 64Z" fill={darken(gari, 0.16)} /><path d="M41 60L52 61M42 57L52 59.4M43 63.5L52 62.6" stroke={lighten(gari, 0.25)} strokeWidth="1.1" />
      {/* the duster */}
      <path d="M40 62L28 78" stroke="#8a6a44" strokeWidth="2.4" strokeLinecap="round" /><path d={blob('duster', 25, 82, 8, 6.5, 8, 0.22)} fill="#6f9a4f" /><path d="M21 80L24 85M27 79L28 86" stroke="#a6c46f" strokeWidth="1.4" strokeLinecap="round" />
    </g>
  ),
  pivot: [55, 61], gift: [72, 90], turn: 22,
};

const crab = '#c0633f';
const quill: Portrait = {
  body: (
    <g>
      <path d="M26 78L12 90M32 82L22 93M74 78L88 90M68 82L78 93" stroke={darken(crab, 0.22)} strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M24 72C14 70 10 60 14 54" stroke={darken(crab, 0.12)} strokeWidth="5" strokeLinecap="round" fill="none" /><path d="M14 56C4 52 4 40 12 37C12 43 14 45 17 46C18 42 20 40 24 41C26 49 22 56 14 56Z" fill={crab} />
      <path d="M22 72C22 50 36 40 50 40C64 40 78 50 78 72C74 84 62 87 50 87C38 87 26 84 22 72Z" fill={crab} />
      <path d="M26 76C36 84 64 84 74 76C68 86 32 86 26 76Z" fill={lighten(crab, 0.38)} />
      {/* today's outfit */}
      <path d="M22 66C22 46 38 36 52 37C68 38 80 50 78 68C72 60 66 64 62 56C58 62 52 60 49 54C45 60 40 58 37 55C33 62 28 58 22 66Z" fill="#6c9a4d" />
      <path d="M30 50C24 42 26 34 32 30C32 38 38 40 38 46ZM42 42C38 32 42 24 48 22C46 30 52 34 50 41Z" fill="#87b45c" />
      <path d="M66 46C70 30 80 18 90 12C92 26 84 40 72 50Z" fill="#f4ead6" /><path d="M68 48C74 36 82 24 89 14" stroke="#c9b38c" strokeWidth="1.4" fill="none" /><path d="M76 34L84 32M73 40L81 39M80 26L87 24" stroke="#c9b38c" strokeWidth="1" />
      <circle cx="35" cy="52" r="4.4" fill="#e9a7b0" /><path d="M35 48V56M31.4 50.4L38.6 53.6M38.6 50.4L31.4 53.6" stroke="#fff" strokeWidth="1" /><path d="M61 44L63 49L68 49L64 52L66 57L61 54L56.6 57L58 52L54 49L59 49Z" fill="#f2c257" />
      <path d="M42 70V63M58 70V63" stroke={darken(crab, 0.2)} strokeWidth="3" /><Goggle x={42} y={65} r={5.2} look={0.8} /><Goggle x={58} y={65} r={5.2} look={0.8} />
      <path d="M38 58.6L45 59.6M62 58.6L55 59.6" stroke={INK} strokeWidth="1.7" strokeLinecap="round" /><Smile x={50} y={75} w={9} /><Blush x={36} y={74} /><Blush x={64} y={74} />
    </g>
  ),
  limb: <g><path d="M76 72C86 70 90 62 87 55" stroke={darken(crab, 0.12)} strokeWidth="5" strokeLinecap="round" fill="none" /><path d="M87 57C97 53 97 41 89 38C89 44 87 46 84 47C83 43 81 41 77 42C75 50 79 57 87 57Z" fill={crab} /></g>,
  pivot: [77, 72], gift: [18, 96],
};

const hermit = '#d9764f';
const lodger: Portrait = {
  body: (
    <g>
      <path d="M38 88C18 90 6 74 10 56C14 34 36 20 56 28C76 36 80 60 70 76C62 88 50 88 38 88Z" fill="#e6c99a" />
      <path d="M40 80C24 80 16 68 19 56C22 42 38 34 50 40C62 46 64 60 57 68C50 75 38 72 37 62C37 55 44 52 48 56" stroke="#b98a5a" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M14 48C20 34 36 25 52 30" stroke="#fff4dc" strokeWidth="3.4" fill="none" strokeLinecap="round" opacity=".85" />
      <path d="M56 86C52 74 58 62 70 62C82 62 90 72 88 86C78 91 66 91 56 86Z" fill={darken(hermit, 0.36)} />
      <path d="M62 90L56 95M72 91L70 97M82 90L87 95" stroke={darken(hermit, 0.12)} strokeWidth="4" strokeLinecap="round" />
      <path d="M58 86C57 76 64 70 72 70C81 70 87 76 86 86C78 90 66 90 58 86Z" fill={hermit} />
      <path d="M67 72L64 58M77 72L80 58" stroke={hermit} strokeWidth="3" strokeLinecap="round" /><Goggle x={64} y={56} r={5} look={0.8} /><Goggle x={80} y={56} r={5} look={0.8} />
      <Smile x={72} y={79} w={7} /><Blush x={63.5} y={79} r={2.8} /><Blush x={81} y={79} r={2.8} />
    </g>
  ),
  limb: (
    <g>
      <path d="M84 82C92 80 94 74 92 69" stroke={darken(hermit, 0.1)} strokeWidth="4" strokeLinecap="round" fill="none" /><path d="M92 71C100 67 99 57 93 55C93 60 91 61 89 62C88 58 86 57 83 58C82 66 86 71 92 71Z" fill={hermit} />
      <path d="M88 55V40" stroke="#f2d77c" strokeWidth="4.6" /><path d="M86 43H88.6M86 46H89.6M86 49H88.6M86 52H89.6" stroke={INK} strokeWidth=".8" />
    </g>
  ),
  pivot: [84, 82], gift: [48, 90],
};

const sunny = '#e8894a';
const arms = Array.from({ length: 17 }, (_, i) => (i / 17) * 360);
const arm = (a: number, k = 1): ReactElement => <path key={a} transform={`translate(50 54) rotate(${a}) scale(${k})`} d="M8-6.6C22-8 36-5.4 42 0C36 5.4 22 8 8 6.6Z" />;
const oldSunny: Portrait = {
  body: (
    <g>
      <g fill={darken(sunny, 0.16)}>{arms.filter((_, i) => i % 2 === 0 && i !== 14).map((a) => arm(a, 1))}</g>
      <g fill={sunny}>{arms.filter((_, i) => i % 2 === 1).map((a) => arm(a, 0.94))}</g>
      <circle cx="50" cy="54" r="19" fill={lighten(sunny, 0.16)} />
      <g fill="#fbe0b4" opacity=".85">{(() => { const r = rng('sunny'); return Array.from({ length: 26 }, (_, i) => { const a = (r.int(0, 16) / 17) * Math.PI * 2; const d = 20 + r.next() * 17; return <circle key={i} cx={r1(50 + Math.cos(a) * d)} cy={r1(54 + Math.sin(a) * d)} r="1.3" />; }); })()}</g>
      <circle cx="43" cy="51" r="5.6" fill="none" stroke="#7a5a3a" strokeWidth="1.5" /><circle cx="57" cy="51" r="5.6" fill="none" stroke="#7a5a3a" strokeWidth="1.5" /><path d="M48.6 51H51.4" stroke="#7a5a3a" strokeWidth="1.5" />
      <Eye x={43} y={51.4} r={2.2} /><Eye x={57} y={51.4} r={2.2} /><path d="M39 43.6q4-2.6 7.6-.6M61 43.6q-4-2.6-7.6-.6" stroke="#fff4e0" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <Smile x={50} y={61} w={9} /><Blush x={38.6} y={60} /><Blush x={61.4} y={60} />
    </g>
  ),
  limb: <g fill={lighten(sunny, 0.06)}>{arm(arms[14]!, 1.02)}</g>, front: <circle cx="50" cy="54" r="0" />, pivot: [54, 42], gift: [50, 84], turn: 16,
};

const octo = '#c5504a';
const inkwell: Portrait = {
  body: (
    <g>
      <g stroke={octo} strokeWidth="8" fill="none" strokeLinecap="round">
        <path d="M36 66C28 84 16 90 9 84C5 80 9 75 13 78" /><path d="M42 70C38 88 30 95 24 93" /><path d="M54 70C56 88 64 94 70 92" /><path d="M48 70C47 84 48 90 46 93" />
        <path d="M60 68C68 82 80 88 87 82C90 78 86 74 83 77" />
      </g>
      <g fill={lighten(octo, 0.46)}><circle cx="18" cy="87" r="1.6" /><circle cx="25" cy="83" r="1.6" /><circle cx="31" cy="77" r="1.6" /><circle cx="70" cy="80" r="1.6" /><circle cx="77" cy="85" r="1.6" /><circle cx="59" cy="84" r="1.5" /><circle cx="37" cy="86" r="1.5" /></g>
      <path d="M26 46C22 22 36 10 50 10C66 10 78 24 73 46C71 58 68 66 62 71C54 75 44 75 37 71C31 66 28 58 26 46Z" fill={octo} />
      <path d="M33 26C36 18 43 15 49 15" stroke={lighten(octo, 0.42)} strokeWidth="3.6" fill="none" strokeLinecap="round" />
      <g fill={darken(octo, 0.18)} opacity=".55"><circle cx="62" cy="22" r="2.4" /><circle cx="67" cy="30" r="1.7" /><circle cx="55" cy="17" r="1.5" /></g>
      <Goggle x={41} y={47} r={6.6} look={1} /><Goggle x={58} y={47} r={6.6} look={1} />
      <path d="M34 37.6L46 38.6" stroke={INK} strokeWidth="2.2" strokeLinecap="round" /><path d="M52 35Q58 27.6 65 33" stroke={INK} strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M45 61Q51 64 56 59" stroke={INK} strokeWidth="1.7" fill="none" strokeLinecap="round" /><Blush x={35} y={57} /><Blush x={64.5} y={57} />
    </g>
  ),
  limb: <g><path d="M66 62C80 62 88 52 86 42C85 36 91 32 94 36" stroke={octo} strokeWidth="7.4" fill="none" strokeLinecap="round" /><circle cx="90" cy="27" r="5.6" fill="#a9b7bd" /><path d="M86.6 25q3-3 6 0" stroke="#dfe8ea" strokeWidth="1.4" fill="none" /></g>,
  pivot: [67, 62], gift: [47, 88], turn: -13,
};

const hare = '#8c9a52';
const dabble: Portrait = {
  body: (
    <g>
      <path d="M8 92C24 86 78 86 94 92C80 97 22 97 8 92Z" fill="#6fa36a" /><path d="M8 92C24 86 78 86 94 92" stroke="#a9cf8a" strokeWidth="1.6" fill="none" />
      <path d="M12 86C14 66 30 54 48 58C50 44 60 36 70 38C84 41 88 56 82 68C80 78 74 88 64 90C44 93 20 93 12 86Z" fill={hare} />
      <path d="M16 78C22 60 40 54 54 62C46 62 44 68 36 66C32 72 24 70 16 78Z" fill={lighten(hare, 0.3)} /><path d="M20 84C28 74 46 70 58 76" stroke={darken(hare, 0.18)} strokeWidth="2" fill="none" strokeLinecap="round" />
      <g fill={darken(hare, 0.26)} opacity=".55"><circle cx="30" cy="80" r="2.4" /><circle cx="42" cy="84" r="1.8" /><circle cx="52" cy="80" r="2.2" /><circle cx="22" cy="87" r="1.6" /></g>
      <path d="M62 42C56 30 56 18 61 14C68 20 70 32 69 41ZM76 42C78 30 84 22 90 22C91 32 86 42 80 47Z" fill={hare} /><path d="M63 36C61 28 61 22 62.4 19C65 24 66 30 66 36ZM80 38C82 31 85 27 88 26C88 32 85 38 82 41Z" fill="#e8b6a0" />
      <Eye x={66} y={54} r={3} /><Eye x={79} y={55} r={3} /><Smile x={72.4} y={61} w={8} /><Blush x={61} y={61} /><Blush x={82} y={62} r={2.6} />
    </g>
  ),
  limb: <g><path d="M74 72C82 74 88 72 90 66" stroke={darken(hare, 0.08)} strokeWidth="6" strokeLinecap="round" fill="none" /><path d="M82 62L97 57L99 70L86 74Z" fill="#fbe7c8" /><path d="M85 65L96 61.4M87 70L97 66.4" stroke="#e79a7d" strokeWidth="1.5" /></g>,
  pivot: [75, 72], gift: [36, 90],
};

const scul = '#a58a63';
const beeline: Portrait = {
  body: (
    <g>
      <path d="M8 90C30 84 72 84 92 90C80 97 22 97 8 90Z" fill="#9fc4bd" opacity=".85" />
      <path d="M74 66C86 54 94 54 97 58C92 64 92 74 96 82C92 86 82 82 74 74Z" fill={darken(scul, 0.14)} /><path d="M83 62L92 60M82 69H91M83 75L92 79" stroke={lighten(scul, 0.3)} strokeWidth="1.2" />
      <path d="M38 48C44 34 52 32 56 36L60 50ZM60 50C66 40 72 42 76 48L76 60Z" fill={darken(scul, 0.1)} />
      <path d="M8 68C10 50 28 44 46 48C64 52 76 60 82 70C74 82 50 88 30 86C16 84 7 78 8 68Z" fill={scul} />
      <path d="M10 74C24 82 50 82 74 74C62 84 44 88 30 86C18 84 11 80 10 74Z" fill={lighten(scul, 0.5)} />
      <g fill={darken(scul, 0.3)} opacity=".6"><path d={blob('b1', 52, 58, 6, 4)} /><path d={blob('b2', 66, 66, 5, 4)} /><path d={blob('b3', 42, 53, 4, 3)} /><circle cx="58" cy="70" r="1.8" /></g>
      <Goggle x={21} y={52} r={8} look={-1.6} ring={darken(scul, 0.1)} /><Goggle x={36} y={51} r={7.4} look={-1.6} ring={darken(scul, 0.1)} />
      <path d="M10 71Q18 77 27 72" stroke={INK} strokeWidth="1.9" fill="none" strokeLinecap="round" /><Blush x={33} y={68} />
    </g>
  ),
  limb: <g><path d="M44 70C52 62 66 66 68 78C60 88 46 86 42 78Z" fill={mix(scul, '#e79a5a', 0.4)} /><path d="M47 73L64 74M47 76L63 80M47 79L57 85" stroke={lighten(scul, 0.5)} strokeWidth="1.4" strokeLinecap="round" /></g>,
  pivot: [45, 75], gift: [14, 88], turn: -20,
};

const pel = '#8a6f5c';
const gust: Portrait = {
  body: (
    <g>
      <path d="M44 88V95M56 88V95M39 96H48M52 96H61" stroke="#d89a4a" strokeWidth="3" strokeLinecap="round" />
      <path d="M24 78C14 74 8 78 5 84C14 88 24 88 32 84Z" fill={darken(pel, 0.22)} />
      <path d="M22 72C24 54 40 48 54 52C68 56 74 70 68 82C60 92 36 92 26 84C22 80 21 76 22 72Z" fill={pel} />
      <path d="M56 60C48 46 54 36 58 28L70 32C66 42 72 52 66 66Z" fill="#f3e8d4" />
      <circle cx="61" cy="23" r="12.6" fill="#f7eeda" /><path d="M52 14C55 6 68 6 72 14C66 12 58 12 52 14Z" fill="#f2cf6b" />
      <path d="M70 19C82 22 93 30 98 40L70 31Z" fill="#e9a24d" />
      <path d="M66 31C76 34 88 37 98 40C92 54 74 54 67 42Z" fill="#e2b07a" /><path d="M74 37C80 44 88 44 92 42" stroke="#c78e58" strokeWidth="1.5" fill="none" />
      {/* the letters she is definitely going to deliver */}
      <path d="M76 24L88 14L95 22L85 32Z" fill="#fffaf0" stroke="#d9c7a4" strokeWidth="1" /><path d="M76.6 24.4L87 23L88.4 14.6" stroke="#d9c7a4" strokeWidth="1" fill="none" />
      <path d="M70 21C80 24 90 31 98 40L72 33Z" fill="#e9a24d" />
      <Goggle x={64} y={21} r={4.6} look={0.6} /><path d="M58.6 14.6L67 14" stroke={INK} strokeWidth="1.8" strokeLinecap="round" /><Blush x={59} y={29} />
      <path d="M46 6L74 9L72 14C64 11 54 11 47 13Z" fill="#46627a" /><path d="M52 7C54 0 68 1 70 8.6Z" fill="#557791" /><circle cx="61" cy="5" r="2" fill="#f2cf6b" />
      <path d="M30 56L62 80" stroke="#5d4636" strokeWidth="2.6" /><rect x="50" y="72" width="17" height="13" rx="3" fill="#a9683f" /><path d="M50 76H67" stroke="#7c492b" strokeWidth="1.4" /><circle cx="58.5" cy="78" r="1.5" fill="#f2cf6b" />
    </g>
  ),
  limb: <g><path d="M46 60C34 52 18 58 8 70C18 76 34 80 46 74Z" fill={darken(pel, 0.12)} /><path d="M14 70C24 70 32 68 40 64M20 74C28 74 34 72 41 69" stroke={lighten(pel, 0.25)} strokeWidth="1.6" fill="none" strokeLinecap="round" /></g>,
  pivot: [45, 66], gift: [82, 90], turn: 24,
};

const pilfer: Portrait = {
  body: (
    <g>
      <path d="M44 86V94M55 86V94M39 95H48M51 95H60" stroke="#e2944a" strokeWidth="3" strokeLinecap="round" />
      <path d="M24 74C12 70 6 74 3 80C12 84 22 84 30 80Z" fill="#5d6873" /><path d="M8 78L3 80L10 82Z" fill="#fff" />
      <path d="M22 72C22 56 34 50 44 50C44 30 52 18 65 18C78 18 84 30 80 42C78 50 74 54 74 62C74 80 60 88 44 88C32 88 22 82 22 72Z" fill="#fbfaf4" />
      <path d="M36 86C52 88 68 80 73 64C76 80 62 90 46 89C42 89 39 88 36 86Z" fill="#dfe4e2" />
      <path d="M78 32C88 30 96 34 97 40C96 44 93 44 91 41C88 43 82 43 78 41Z" fill="#f0b13f" /><path d="M78 37C84 37 90 37.4 94 38.6" stroke="#c98a2c" strokeWidth="1.3" fill="none" /><ellipse cx="90" cy="41" rx="2.2" ry="1.6" fill="#e0553f" />
      <Goggle x={61} y={31} r={6} look={1.8} ring="#cfd6d6" /><Goggle x={75} y={30} r={4.6} look={-0.8} ring="#cfd6d6" />
      <path d="M54 22L66 24M71 23L80 21" stroke="#5d6873" strokeWidth="2.2" strokeLinecap="round" /><Blush x={60} y={43} />
      <path d="M62 60L65 57.6L68.6 58.4L72 56.6L73.4 60.4C73 65 70 67.6 67.4 69C64.6 67 62 64.6 62 60Z" fill="#f2c257" stroke="#c98a2c" strokeWidth="1" /><path d="M66 62.4L67.4 64L70.4 60.6" stroke="#8a5a1c" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </g>
  ),
  limb: <g><path d="M50 60C38 54 22 60 8 74C22 82 42 82 52 72Z" fill="#8b98a3" /><path d="M8 74C14 72 19 72 24 74C20 78 14 78 8 74Z" fill="#3e4650" /><path d="M30 68C36 66 42 66 47 66M28 74C35 74 41 73 47 71" stroke="#b9c4cb" strokeWidth="1.6" fill="none" strokeLinecap="round" /></g>,
  pivot: [50, 65], gift: [80, 88], turn: 26,
};

const stilts: Portrait = {
  body: (
    <g>
      <ellipse cx="50" cy="93" rx="30" ry="3.6" fill="#9fc4bd" opacity=".75" /><ellipse cx="48" cy="93" rx="13" ry="1.8" fill="#fff" opacity=".7" />
      <path d="M48 66V93" stroke="#4d5560" strokeWidth="2.6" strokeLinecap="round" /><path d="M54 66L62 76L53 80" stroke="#4d5560" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M22 66C28 50 44 44 58 48C68 52 68 62 60 67C48 73 32 72 22 66Z" fill="#fffdf6" /><path d="M22 66C16 68 11 73 9 78C18 78 28 74 34 70Z" fill="#eef0ea" />
      <path d="M57 52C70 50 70 40 62 33C54 26 56 14 66 13" stroke="#fffdf6" strokeWidth="6.6" fill="none" strokeLinecap="round" /><circle cx="67" cy="13.6" r="6.4" fill="#fffdf6" />
      <path d="M72 11L96 16L72 17.4Z" fill="#f0b13f" /><path d="M72 15L95 16" stroke="#c98a2c" strokeWidth=".9" />
      <path d="M61 9.6C54 7 50 9 46 13" stroke="#fffdf6" strokeWidth="2" fill="none" strokeLinecap="round" />
      <Eye x={68.6} y={12.4} r={1.9} /><path d="M65.4 8.6H71.4" stroke="#8a94a0" strokeWidth="1.3" strokeLinecap="round" /><Blush x={65} y={17} r={2} />
    </g>
  ),
  limb: <g><path d="M58 53C46 48 30 54 18 68C30 74 50 72 60 62Z" fill="#f0f2ea" /><path d="M24 67C34 64 42 62 52 58M32 70C40 68 46 66 54 62" stroke="#cdd6d2" strokeWidth="1.6" fill="none" strokeLinecap="round" /></g>,
  pivot: [58, 57], gift: [72, 88], turn: 18,
};

const beav = '#85573a';
const madamTooth: Portrait = {
  body: (
    <g>
      <path d="M30 80C14 72 4 78 4 88C10 95 26 95 36 90Z" fill="#5b4436" /><path d="M10 84L26 92M16 80L32 89M9 91L22 80M18 94L31 82" stroke="#7a6150" strokeWidth="1.1" />
      <path d="M26 74C26 54 38 48 54 48C72 48 82 60 80 78C78 92 66 94 52 94C36 94 26 88 26 74Z" fill={beav} /><path d="M38 80C38 66 46 60 54 60C64 60 70 68 70 80C68 90 60 92 54 92C46 92 39 90 38 80Z" fill={lighten(beav, 0.42)} />
      <circle cx="37" cy="19" r="6" fill={beav} /><circle cx="71" cy="19" r="6" fill={beav} /><circle cx="37" cy="19" r="3" fill={lighten(beav, 0.35)} /><circle cx="71" cy="19" r="3" fill={lighten(beav, 0.35)} />
      <path d="M32 34C32 20 42 13 54 13C66 13 76 20 76 34C76 48 66 55 54 55C42 55 32 48 32 34Z" fill={beav} />
      <path d="M41 41C41 34 48 32 54 32C60 32 67 34 67 41C67 49 60 52 54 52C48 52 41 49 41 41Z" fill={lighten(beav, 0.42)} />
      <ellipse cx="54" cy="35.4" rx="5" ry="3.6" fill={INK} /><path d="M50 43.4H58V52C58 53.4 50 53.4 50 52Z" fill="#fff3d0" stroke="#d8bd84" strokeWidth=".9" /><path d="M54 43.4V52.6" stroke="#d8bd84" strokeWidth="1" />
      <Eye x={44} y={29.6} r={2.8} /><Eye x={64} y={29.6} r={2.8} /><path d="M39.6 23.4L47 24.6M68.4 23.4L61 24.6" stroke={darken(beav, 0.4)} strokeWidth="2" strokeLinecap="round" /><Blush x={38} y={39} /><Blush x={70} y={39} />
      <circle cx="44" cy="29.8" r="5.4" fill="none" stroke="#f2cf6b" strokeWidth="1.3" /><path d="M39 32C36 38 38 46 42 50" stroke="#f2cf6b" strokeWidth="1" fill="none" />
      <path d="M31 62C38 56 44 58 48 62M31 62L36 74" stroke={darken(beav, 0.14)} strokeWidth="6.6" strokeLinecap="round" fill="none" />
      <path d="M38 62L56 72L50 84L32 74Z" fill="#fbf1d9" stroke="#d9c7a4" strokeWidth="1" /><path d="M39 68L51 74.6M37 72L49 78.6" stroke="#b79f74" strokeWidth="1.2" />
    </g>
  ),
  limb: <g><path d="M74 64C84 62 90 56 90 48" stroke={darken(beav, 0.1)} strokeWidth="7.4" strokeLinecap="round" fill="none" /><path d="M83 56L97 32" stroke="#a87a48" strokeWidth="3" strokeLinecap="round" /><path d="M94 37C99 36 100 31 98 27C94 29 92 33 94 37Z" fill="#87b45c" /></g>,
  pivot: [75, 64], gift: [54, 92], turn: -13,
};

const whale = '#7d8d99';
const travelers: Portrait = {
  body: (
    <g>
      <g stroke="#cfe6ea" strokeWidth="3" fill="none" strokeLinecap="round"><path d="M34 36V24M34 26C32 18 26 16 22 19M34 26C36 18 42 16 46 19" /><path d="M73 62V56M73 57C72 53 69 52.4 67 54M73 57C74 53 77 52.4 79 54" strokeWidth="2.2" /></g>
      <path d="M4 82C6 54 22 38 44 40C62 42 72 58 78 82Z" fill={whale} /><path d="M4 82C6 70 10 62 16 56C16 66 22 76 34 82Z" fill={lighten(whale, 0.42)} />
      <path d="M9 74L20 82M12 68L27 82" stroke={darken(whale, 0.12)} strokeWidth="1.1" />
      <g fill="#e9e2d2"><circle cx="40" cy="47" r="2.3" /><circle cx="46" cy="50" r="1.6" /><circle cx="54" cy="52" r="2.1" /><circle cx="36" cy="52" r="1.4" /><circle cx="60" cy="60" r="1.6" /></g>
      <Eye x={25} y={64} r={2.7} /><path d="M20.6 59.4q4-2.4 8-.4" stroke={darken(whale, 0.4)} strokeWidth="1.4" fill="none" strokeLinecap="round" /><path d="M7 74C14 74 22 73 28 70" stroke={INK} strokeWidth="1.5" fill="none" strokeLinecap="round" />
      <path d="M58 86C58 70 66 63 76 64C86 65 92 74 94 86Z" fill={lighten(whale, 0.18)} /><path d="M58 86C58 80 60 75 63 71C64 78 68 83 76 86Z" fill={lighten(whale, 0.55)} />
      <Eye x={69} y={76} r={2.6} /><Smile x={63.6} y={80.6} w={6} /><Blush x={72} y={81.4} r={2.4} /><circle cx="82" cy="69.6" r="1.4" fill="#e9e2d2" />
    </g>
  ),
  limb: <path d="M84 84C82 70 84 58 88 50C80 50 74 44 74 36C82 36 88 40 91 46C93 40 96 36 100 34C102 42 100 50 94 53C92 62 92 72 94 84Z" fill={darken(whale, 0.12)} />,
  front: (
    <g><path d="M-4 84q8-5 16 0t16 0t16 0t16 0t16 0t16 0t16 0C110 98 88 104 52 104S-6 98-4 84Z" fill="#5d98a6" /><path d="M-4 84q8-5 16 0t16 0t16 0t16 0t16 0t16 0t16 0" stroke="#d9eff0" strokeWidth="2" fill="none" /><path d="M12 92q5-3 10 0t10 0M56 93q5-3 10 0t10 0" stroke="#a9d2d8" strokeWidth="1.6" fill="none" strokeLinecap="round" /></g>
  ),
  pivot: [89, 84], gift: [50, 82], turn: 11,
};

const shellTones = ['#b59a78', '#a3895f', '#c2ab88', '#9a8a78', '#b08f6c'];
function Limpet({ x, k, i, mood }: { x: number; k: number; i: number; mood: 'look' | 'sleepy' | 'cross' }): ReactElement {
  const c = shellTones[i]!;
  return (
    <g transform={`translate(${x} 76) scale(${k})`}>
      <path d="M-11 4C-8-4 8-4 11 4C8 8-8 8-11 4Z" fill={darken(c, 0.45)} />
      {mood === 'sleepy' ? <><Sleepy x={-3.6} y={2.6} w={4.6} /><Sleepy x={4} y={2.6} w={4.6} /></> : <><circle cx="-3.6" cy="3" r="2.8" fill="#fffdf4" /><circle cx="4" cy="3" r="2.8" fill="#fffdf4" /><circle cx={mood === 'look' ? -2.6 : -3.2} cy="3.2" r="1.5" fill={INK} /><circle cx={mood === 'look' ? 5 : 3.6} cy="3.2" r="1.5" fill={INK} /></>}
      <path d="M-13 1.4C-9-10-3-20 1-20C5-20 10-10 13 1.4C8-2-8-2-13 1.4Z" fill={c} /><path d="M1-20C-1-14-5-6-7-1.6M1-20C1-12 0-6 0-1.8M1-20C4-14 6-7 7.6-1.4" stroke={darken(c, 0.24)} strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <path d="M-9-5.4C-3-7.6 4-7.6 9.4-5" stroke={lighten(c, 0.45)} strokeWidth="1.3" fill="none" strokeLinecap="round" />
    </g>
  );
}
const limpetRow: Portrait = {
  body: (
    <g>
      <path d="M2 84C10 74 28 77 50 76C74 76 92 74 98 84C100 96 86 98 50 98C14 98 0 96 2 84Z" fill="#6b7080" /><path d="M6 82C20 76 80 76 94 82" stroke="#8f95a6" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path d={blob('moss', 22, 92, 10, 3.4)} fill="#7d9a55" /><path d={blob('moss2', 76, 91, 13, 3.4)} fill="#7d9a55" />
      <Limpet x={14} k={0.84} i={0} mood="look" /><Limpet x={32} k={1.02} i={1} mood="cross" /><Limpet x={70} k={0.98} i={3} mood="sleepy" /><Limpet x={87} k={0.8} i={4} mood="cross" />
    </g>
  ),
  limb: <Limpet x={51} k={1.16} i={2} mood="look" />, pivot: [38, 80], gift: [50, 92], turn: -14,
};

const fizzC = '#8d5cc0';
const plume = (x: number, y: number, a: number, k = 1): ReactElement => <g key={`${x}-${a}`} transform={`translate(${x} ${y}) rotate(${a}) scale(${k})`}><path d="M-3 0C-5-10-3-18 0-24C3-18 5-10 3 0Z" fill="#f08a3c" /><path d="M-1.4-16C-1-19 0-22 0-24C0-22 1-19 1.4-16Z" fill="#ffe08a" stroke="#ffe08a" strokeWidth="1.4" /></g>;
const fizz: Portrait = {
  body: (
    <g>
      <ellipse cx="48" cy="93" rx="40" ry="3" fill="#3b4a66" opacity=".28" />
      {[[16, 78, -48, 0.7], [23, 70, -34, 0.86], [31, 65, -22, 1], [40, 62, -10, 1.06]].map(([x, y, a, k]) => plume(x!, y!, a!, k))}
      <path d="M4 90C10 78 24 64 42 62C50 48 62 42 74 46C88 50 92 64 84 76C78 86 66 92 50 92C32 93 14 93 4 90Z" fill={fizzC} />
      <path d="M4 90C16 84 24 90 34 86C44 91 52 86 60 88C68 86 78 80 84 74C80 86 66 92 50 92C32 93 14 93 4 90Z" fill="#f6c84f" />
      <path d="M22 78C32 70 42 68 50 70" stroke={lighten(fizzC, 0.4)} strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <g fill="#f6c84f"><circle cx="34" cy="78" r="1.8" /><circle cx="44" cy="76" r="1.5" /><circle cx="26" cy="83" r="1.4" /><circle cx="52" cy="80" r="1.6" /></g>
      <path d="M66 48C62 38 60 32 62 25M78 49C80 40 84 34 88 30" stroke="#f08a3c" strokeWidth="4.4" strokeLinecap="round" /><path d="M59 33L65 31M60 37L66 35M80 40L86 42M82 36L88 38" stroke="#ffe08a" strokeWidth="1.6" strokeLinecap="round" />
      <Eye x={66} y={62} r={3} /><path d="M75 62q3.4 2.8 7 0" stroke={INK} strokeWidth="1.9" fill="none" strokeLinecap="round" /><path d="M62.6 57.8L60 55.6M65 57L64 54M82 60L85 58" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M68 70Q74 75 79 69" stroke={INK} strokeWidth="1.7" fill="none" strokeLinecap="round" /><Blush x={61} y={68} /><Blush x={83} y={67} r={2.6} />
    </g>
  ),
  limb: <g>{plume(48, 60, 8, 1.24)}{plume(54, 58, 22, 1)}</g>, pivot: [50, 60], gift: [88, 88],
};

const aba = '#9a6f5c';
const barnaby: Portrait = {
  body: (
    <g>
      <path d="M4 88C16 78 84 78 96 88C98 97 84 98 50 98C16 98 2 97 4 88Z" fill="#56607a" /><path d="M10 86C28 80 72 80 90 86" stroke="#7883a0" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M14 80C22 74 78 74 86 80C84 89 70 90 50 90C30 90 16 89 14 80Z" fill="#6d5566" />
      <path d="M18 84C30 90 70 90 82 84C78 90 66 92 50 92C34 92 22 90 18 84Z" fill="#e8c8a8" />
      <Eye x={40} y={80} r={3.2} /><Eye x={56} y={80} r={3.2} /><Smile x={48} y={84.6} w={5} /><Blush x={33.6} y={84} /><Blush x={62.4} y={84} />
      <path d="M22 86L12 82M24 88L14 88M78 86L88 82" stroke="#e8c8a8" strokeWidth="2.6" strokeLinecap="round" />
    </g>
  ),
  limb: (
    <g>
      <path d="M8 74C10 60 90 60 92 74C84 82 16 82 8 74Z" fill="#9fe0d6" /><path d="M14 75C30 70 60 69 88 74C82 79 64 79 50 78C36 79 22 79 14 75Z" fill="#f3b6d2" /><path d="M24 76C40 72 66 73 80 76C66 79 38 79 24 76Z" fill="#ffe9a8" />
      <path d="M8 74C8 48 28 32 52 32C76 32 92 50 92 74C72 65 28 65 8 74Z" fill={aba} />
      <path d="M17 62C26 46 40 39 56 40M26 60C34 50 46 46 60 47" stroke={darken(aba, 0.2)} strokeWidth="2.2" fill="none" strokeLinecap="round" /><path d="M62 38C74 42 82 50 85 60" stroke={lighten(aba, 0.3)} strokeWidth="3" fill="none" strokeLinecap="round" />
      <g fill={darken(aba, 0.42)}><ellipse cx="72" cy="56" rx="2.6" ry="2.1" /><ellipse cx="64" cy="53" rx="2.3" ry="1.9" /><ellipse cx="56" cy="52" rx="2" ry="1.7" /><ellipse cx="79" cy="61" rx="2.8" ry="2.2" /></g>
      <path d={blob('weed', 36, 38, 9, 5, 8, 0.25)} fill="#7d9a55" /><path d="M34 35C32 28 34 24 38 21C40 27 40 32 38 36Z" fill="#92b364" /><circle cx="26" cy="50" r="3" fill="#e6dccb" /><circle cx="26" cy="50" r="1.1" fill="#a6937a" />
    </g>
  ),
  pivot: [90, 74], gift: [18, 90], turn: 9,
};

export const PORTRAITS: Readonly<Record<string, Portrait>> = {
  bramble, marigold, quill, lodger, 'old-sunny': oldSunny, inkwell, dabble, beeline, gust, pilfer, stilts,
  'madam-tooth': madamTooth, travelers, 'limpet-row': limpetRow, fizz, barnaby,
};

/** A small kelp-tied bundle, centred on its own middle. */
export function Bundle(): ReactElement {
  return (
    <g>
      <path d="M-9-3C-6-8 6-8 9-3C11 4 8 9 0 9C-8 9-11 4-9-3Z" fill="#e8cfa0" /><path d="M-9-1C-4 1 4 1 9-1M0-6V9" stroke="#5f8a4a" strokeWidth="2.4" fill="none" />
      <path transform="translate(0 -5) rotate(-150)" d={leaf(9, 3)} fill="#7da85a" /><path transform="translate(0 -5) rotate(-30)" d={leaf(9, 3)} fill="#7da85a" /><circle cy="-5" r="2.2" fill="#5f8a4a" />
    </g>
  );
}
