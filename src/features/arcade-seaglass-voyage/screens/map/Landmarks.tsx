// Eight small code-drawn landmarks, one per kind of island. Decorative: the island's name is always written beside them.
import type { ReactNode } from 'react';
import type { LandmarkId } from '../../content/chapters';

const INK = '#22405C';
const line = { stroke: INK, strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** The little hill of sand everything stands on, with a lap of water in front. */
function Shore({ children }: { children: ReactNode }) {
  return (
    <>
      <ellipse cx="60" cy="88" rx="54" ry="10" fill="#7CC6D6" opacity="0.55" />
      {children}
      <path d="M8 90c8-5 14-5 21 0s14 5 21 0 14-5 21 0 14 5 21 0 13-5 20 0" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
    </>
  );
}
const Sand = ({ d = 'M14 88c8-16 26-22 46-22s38 6 46 22z' }: { d?: string }) => <path d={d} fill="#F2D49B" {...line} />;

function Jetty() {
  return (
    <Shore>
      <Sand d="M6 88c4-14 18-20 32-20s24 8 28 20z" />
      {[52, 70, 88, 104].map((x) => <path key={x} d={`M${x} 60v28`} {...line} stroke="#7A5236" strokeWidth="5" />)}
      <path d="M40 54h72v9H40z" fill="#C98F5A" {...line} />
      <path d="M54 54v9M68 54v9M82 54v9M97 54v9" {...line} strokeWidth="2" />
      <path d="M100 54V30" {...line} /><path d="M100 30l-20 6 20 7z" fill="#F0705A" {...line} />
      <circle cx="24" cy="76" r="4" fill="#9FB4C4" {...line} strokeWidth="2" /><circle cx="35" cy="81" r="3" fill="#D7E1E8" {...line} strokeWidth="2" />
    </Shore>
  );
}
function Kelp() {
  const frond = (x: number, h: number, fill: string) => (
    <path key={x} d={`M${x} 88c-9-${h * 0.3} 9-${h * 0.45} 0-${h * 0.7}s6-${h * 0.2} 2-${h * 0.3}c12 ${h * 0.2} 2 ${h * 0.35} 8 ${h * 0.55}s-6 ${h * 0.3}-4 ${h * 0.45}z`} fill={fill} {...line} />
  );
  return (
    <Shore>
      <Sand d="M20 88c6-9 22-12 40-12s34 3 40 12z" />
      {frond(30, 58, '#4FA36B')}{frond(50, 74, '#6CBF7E')}{frond(72, 66, '#3F8F68')}{frond(90, 46, '#6CBF7E')}
      <circle cx="62" cy="34" r="4" fill="#F4C95D" {...line} strokeWidth="2" /><circle cx="42" cy="50" r="3.5" fill="#F4C95D" {...line} strokeWidth="2" />
    </Shore>
  );
}
function Stair() {
  return (
    <Shore>
      <path d="M12 88V76h18V64h18V52h18V40h18V28h24v60z" fill="#F2D49B" {...line} />
      <path d="M30 76h78M48 64h60M66 52h42M84 40h24" {...line} strokeWidth="2" opacity="0.45" />
      <path d="M96 28V12" {...line} /><path d="M96 12c8-3 10 5 17 1v9c-7 4-9-4-17-1z" fill="#6C7BD9" {...line} />
      <path d="M20 72c2-3 5-3 7 0" {...line} strokeWidth="2" fill="none" />
    </Shore>
  );
}
function Lighthouse() {
  return (
    <Shore>
      <Sand />
      <path d="M72 26l38-12v30z" fill="#FFE38A" opacity="0.7" />
      <path d="M50 72l5-42h14l5 42z" fill="#FFF7EA" {...line} />
      <path d="M52.7 50h18.7l1.2 10H51.5z" fill="#F0705A" {...line} />
      <path d="M53 18h18v12H53z" fill="#FFD966" {...line} /><path d="M49 18l13-11 13 11z" fill="#F0705A" {...line} />
      <path d="M59 72v-7a3 3 0 0 1 6 0v7z" fill={INK} />
      <circle cx="32" cy="80" r="3" fill="#FFF7EA" {...line} strokeWidth="2" /><circle cx="90" cy="81" r="3.5" fill="#FFF7EA" {...line} strokeWidth="2" />
    </Shore>
  );
}
function Arch() {
  return (
    <Shore>
      <path d="M14 88c0-40 14-64 46-64s46 24 46 64H82c0-24-6-40-22-40S38 64 38 88z" fill="#A9B7C9" {...line} />
      <path d="M26 58l9 4M46 32l5 9M78 36l-6 8M96 62l-9 3" {...line} strokeWidth="2" opacity="0.5" />
      <path d="M44 24c4-8 10-6 14-10M66 23c4-6 9-4 12-7" {...line} stroke="#4FA36B" fill="none" />
      <path d="M50 70c5-3 9 3 14 0s8 2 10 0" {...line} stroke="#5AA7C9" fill="none" />
    </Shore>
  );
}
function Lanterns() {
  const lamp = (x: number, top: number, fill: string) => (
    <g key={x}>
      <circle cx={x} cy={top + 9} r="15" fill="#FFE38A" opacity="0.45" />
      <path d={`M${x} ${top + 18}V78`} {...line} />
      <path d={`M${x - 7} ${top + 2}h14l3 14H${x - 10}z`} fill={fill} {...line} /><path d={`M${x - 5} ${top + 2}l5-6 5 6z`} fill={INK} {...line} strokeWidth="2" />
    </g>
  );
  return (
    <Shore>
      {lamp(34, 34, '#FFC857')}{lamp(62, 16, '#FFD966')}{lamp(90, 40, '#FFB347')}
      <path d="M12 88c4-12 12-14 22-14s12 8 26 4 16-8 28-4 16 6 20 14z" fill="#8797AB" {...line} />
    </Shore>
  );
}
function Garden() {
  const bloom = (x: number, y: number, fill: string) => (
    <g key={`${x}.${y}`}>
      <path d={`M${x} ${y}V74`} {...line} stroke="#4FA36B" />
      {[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={x + 6 * Math.cos((a * Math.PI) / 180)} cy={y + 6 * Math.sin((a * Math.PI) / 180)} r="4.5" fill={fill} stroke={INK} strokeWidth="1.5" />)}
      <circle cx={x} cy={y} r="3.5" fill="#FFD966" stroke={INK} strokeWidth="1.5" />
    </g>
  );
  return (
    <Shore>
      {bloom(28, 52, '#F28DB2')}{bloom(46, 36, '#F7B5CC')}{bloom(64, 48, '#E86A9A')}{bloom(82, 32, '#F28DB2')}{bloom(98, 54, '#F7B5CC')}
      <path d="M10 88c6-14 22-18 50-18s44 4 50 18z" fill="#9FC98A" {...line} />
      <path d="M30 80l3-4 3 4M74 82l3-4 3 4" {...line} strokeWidth="2" fill="none" />
    </Shore>
  );
}
function Reef() {
  return (
    <Shore>
      <circle cx="88" cy="22" r="12" fill="#FFF1C2" {...line} /><path d="M83 18a8 8 0 0 0 8 11" {...line} strokeWidth="2" fill="none" opacity="0.5" />
      <path d="M34 88V62M34 72c-12-2-14-10-12-20M34 66c10-2 12-9 11-18" {...line} stroke="#F0705A" strokeWidth="7" fill="none" />
      <path d="M74 88c-14-2-18-18-10-26 4 5 7 4 10-3 3 8 7 7 11 3 7 9 3 24-11 26z" fill="#B48BE0" {...line} />
      <path d="M52 88c0-8 3-12 7-14M98 88c1-7 4-10 8-12" {...line} stroke="#4FA36B" fill="none" />
      <circle cx="100" cy="58" r="3" fill="#D7F0F5" {...line} strokeWidth="2" /><circle cx="52" cy="44" r="4" fill="#D7F0F5" {...line} strokeWidth="2" />
    </Shore>
  );
}

const ART: Record<LandmarkId, () => ReactNode> = {
  jetty: Jetty, kelp: Kelp, stair: Stair, lighthouse: Lighthouse, arch: Arch, lanterns: Lanterns, garden: Garden, reef: Reef,
};

export function Landmark({ id, size = 96, flag }: { id: LandmarkId; size?: number; /** A flag runs up when the island is charted. */ flag?: boolean }) {
  const Art = ART[id];
  return (
    <svg viewBox="0 0 120 100" width={size} height={(size * 100) / 120} aria-hidden="true" className="shrink-0 overflow-visible">
      <Art />
      {flag && (
        <g className="sgv-flag">
          <path d="M16 80V38" {...line} /><path d="M16 38c9-4 12 5 20 1v14c-8 4-11-5-20-1z" fill="#F4B731" {...line} />
        </g>
      )}
    </svg>
  );
}
