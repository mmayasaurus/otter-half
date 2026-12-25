// The places of the Cove as small 4:3 pictures (spec 6.6): six shared pieces plus one signature shape each.
// They are pictures of places, so they keep their own light in both themes.
import type { ReactNode } from 'react';

const INK = '#2B2320';
const WOOD = '#B98654';
const WOOD_DARK = '#8C5F38';
const line = { stroke: INK, strokeWidth: 1.8, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

// ---- shared pieces ------------------------------------------------------------------------------------------
function Water({ y = 78, color, light = '#ffffff' }: { y?: number; color: string; light?: string }): ReactNode {
  return (
    <g>
      <path d={`M0 ${y}q20-5 40 0t40 0 40 0 40 0V120H0Z`} fill={color} />
      <path d={`M14 ${y + 14}q12-3 24 0M96 ${y + 11}q13-3 26 0M56 ${y + 27}q14-3 28 0`} fill="none" stroke={light} strokeWidth={2} strokeLinecap="round" opacity={0.55} />
    </g>
  );
}
function Rock({ x, y, s = 1, color = '#8E8A86' }: { x: number; y: number; s?: number; color?: string }): ReactNode {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-34 0C-36-14-24-22-12-22-4-30 14-28 20-18 32-17 36-6 34 0Z" fill={color} {...line} />
      <path d="M-22-10q8-7 16-5M8-17q8 1 12 7" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" opacity={0.35} />
    </g>
  );
}
function Frond({ x, y, h, lean = 0, color = '#5F9556' }: { x: number; y: number; h: number; lean?: number; color?: string }): ReactNode {
  const leaves = Math.max(2, Math.round(h / 14));
  return (
    <g transform={`translate(${x} ${y}) rotate(${lean})`}>
      <path d={`M0 0Q4 ${-h / 2} 0 ${-h}`} fill="none" stroke="#355B35" strokeWidth={3} strokeLinecap="round" />
      {Array.from({ length: leaves }, (_, i) => {
        const at = -((i + 0.7) / leaves) * h;
        return <path key={i} transform={`translate(${i % 2 ? 1 : 2} ${at}) scale(${i % 2 ? -1 : 1} 1)`} d="M0 0Q8-9 18-6 12 4 0 0Z" fill={color} stroke="#355B35" strokeWidth={1.2} strokeLinejoin="round" />;
      })}
    </g>
  );
}
function Plank({ x, y, w }: { x: number; y: number; w: number }): ReactNode {
  return <g><path d={`M${x} ${y}h${w}l-3 8H${x + 3}Z`} fill={WOOD} {...line} /><path d={`M${x + 8} ${y + 4}h${w * 0.4}`} stroke={WOOD_DARK} strokeWidth={1.4} strokeLinecap="round" /></g>;
}
function Lantern({ x, y, r = 11, glow = true }: { x: number; y: number; r?: number; glow?: boolean }): ReactNode {
  return (
    <g>
      {glow && <circle cx={x} cy={y} r={r * 2.1} fill="#FFE08A" opacity={0.22} />}
      <circle cx={x} cy={y} r={r} fill="#FFD877" {...line} />
      <path d={`M${x - r * 0.5} ${y - r * 0.85}h${r}l-2-4h${-r + 4}Z`} fill={WOOD_DARK} {...line} />
      <path d={`M${x - r * 0.45} ${y - r * 0.2}q2-5 5-5`} fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" />
    </g>
  );
}
function Shell({ x, y, s = 1, color = '#F1B8A2' }: { x: number; y: number; s?: number; color?: string }): ReactNode {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-9 0C-12-9-6-15 0-15S12-9 9 0L4 4H-4Z" fill={color} {...line} />
      <path d="M0 3V-12M-4 3-6-9M4 3 6-9" stroke={INK} strokeWidth={1} opacity={0.55} />
    </g>
  );
}
const Sun = ({ x, y, r, color }: { x: number; y: number; r: number; color: string }): ReactNode => <circle cx={x} cy={y} r={r} fill={color} />;

// ---- one signature shape per place --------------------------------------------------------------------------
interface Vignette { sky: [string, string]; art: ReactNode }
const PLACES: Record<string, Vignette> = {
  'pet-goals': {
    sky: ['#FFE3A6', '#FFF3D9'],
    art: (
      <>
        <Sun x={122} y={30} r={14} color="#FFC857" />
        <Water color="#7CC3C4" y={82} />
        <Rock x={78} y={100} s={1.5} />
        <Shell x={64} y={56} s={0.95} /><Shell x={94} y={57} s={0.9} color="#F6DDA8" /><Shell x={79} y={52} color="#CDB6E4" />
        <path d="M50 56h58l-7 24q-22 6-44 0Z" fill={WOOD} {...line} />
        <path d="M52 63h54M55 71h48M66 57l3 24M79 57v25M92 57l-3 24" stroke={WOOD_DARK} strokeWidth={1.6} />
        <path d="M54 56C54 24 104 24 104 56" fill="none" stroke={INK} strokeWidth={5.4} /><path d="M54 56C54 24 104 24 104 56" fill="none" stroke={WOOD} strokeWidth={2.8} />
      </>
    ),
  },
  'pet-checkin': {
    sky: ['#BFE5E1', '#E6F6F2'],
    art: (
      <>
        <Water color="#6DB7B4" y={48} />
        {[58, 70, 82].map((y, row) => [0, 1, 2, 3, 4].map((i) => (
          <path key={`${y}-${i}`} transform={`translate(${10 + i * 15 + (row % 2) * 7} ${y})`} d="M0 0q3-9 9-8-1 4 2 6 4-3 6-1" fill="none" stroke="#E9FBF7" strokeWidth={2.4} strokeLinecap="round" />
        )))}
        <ellipse cx={112} cy={74} rx={33} ry={17} fill="#8E8A86" {...line} />
        <ellipse cx={112} cy={72} rx={25} ry={11.5} fill="#D9F4F5" {...line} />
        <path d="M98 71q8-6 18-5" stroke="#fff" strokeWidth={3} strokeLinecap="round" fill="none" />
        <Frond x={24} y={118} h={26} lean={-8} /><Shell x={136} y={98} s={0.8} />
      </>
    ),
  },
  'pet-voyages': {
    sky: ['#8FD0F2', '#DDF3FB'],
    art: (
      <>
        <Sun x={34} y={28} r={11} color="#FFE48E" />
        <path d="M92 26q8-10 18-3 11-4 14 6H86q0-5 6-3Z" fill="#fff" opacity={0.9} />
        <Water color="#3E9BB5" y={58} />
        <path d="M0 58h160" stroke="#fff" strokeWidth={1.4} opacity={0.6} />
        <path d="M20 112Q50 92 70 90M34 118Q58 100 74 97" fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" opacity={0.6} />
        <path d="M64 86a28 11 0 1 0 56 0a28 11 0 1 0-56 0ZM76 85a16 5 0 1 1 32 0a16 5 0 1 1-32 0Z" fillRule="evenodd" fill="#E4B26F" {...line} />
        <path d="M92 80V38" {...line} strokeWidth={3} /><path d="M93 40q16-5 30 0l-5 9 5 9q-15-4-30 0Z" fill="#E5694F" {...line} />
      </>
    ),
  },
  'pet-calm': {
    sky: ['#CDBBE6', '#F2E4EE'],
    art: (
      <>
        <Sun x={80} y={34} r={13} color="#FFF1DC" />
        <Rock x={16} y={66} s={0.8} color="#7E7896" /><Rock x={146} y={68} s={0.9} color="#7E7896" />
        <path d="M0 62h160v58H0Z" fill="#8C93C4" />
        <ellipse cx={80} cy={92} rx={58} ry={19} fill="none" stroke="#F4ECFA" strokeWidth={2} opacity={0.6} />
        <ellipse cx={80} cy={92} rx={36} ry={11.5} fill="none" stroke="#F4ECFA" strokeWidth={2.4} opacity={0.8} />
        <ellipse cx={80} cy={92} rx={14} ry={4.5} fill="#F4ECFA" />
        <path d="M70 66h20M74 71h12" stroke="#FFF1DC" strokeWidth={2.4} strokeLinecap="round" opacity={0.8} />
      </>
    ),
  },
  'pet-market': {
    sky: ['#FFD9C4', '#FFF0E2'],
    art: (
      <>
        <Water color="#6FBDB9" y={88} />
        <path d="M0 98q40-10 80-4t80-2V120H0Z" fill="#EBCF9C" />
        <path d="M44 42V98M116 42V98" {...line} strokeWidth={6} /><path d="M44 42V98M116 42V98" stroke={WOOD} strokeWidth={3.4} />
        <Plank x={36} y={74} w={88} />
        <Shell x={58} y={70} s={0.9} /><Shell x={80} y={70} s={1} color="#CDB6E4" /><Lantern x={102} y={65} r={7} glow={false} />
        <path d="M34 26h92l9 20H25Z" fill="#FFF7EA" {...line} />
        {[34, 65, 96].map((x) => <path key={x} d={`M${x} 26h15l${(x - 58) / 12} 20h-17Z`} fill="#E5694F" />)}
        <path d="M25 46q9 12 18 0 9 12 18 0 9 12 19 0 9 12 18 0 9 12 18 0 9 12 19 0" fill="#FFF7EA" {...line} />
        <path d="M34 26h92l9 20H25Z" fill="none" {...line} />
      </>
    ),
  },
  'pet-wardrobe': {
    sky: ['#C8E3F1', '#EEF7FA'],
    art: (
      <>
        <path d="M0 58q40-8 80 0t80-2V120H0Z" fill="#C9D8B0" />
        <ellipse cx={66} cy={88} rx={52} ry={23} fill="#8E8A86" {...line} />
        <ellipse cx={66} cy={86} rx={43} ry={17} fill="#8AD0DC" {...line} />
        <path d="M40 84q12-9 28-8M52 93q14 5 30 0" fill="none" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" opacity={0.8} />
        <Rock x={124} y={84} s={0.9} />
        <path d="M98 66q24-16 48 0l-2 9q-22-12-44 0Z" fill="#E5694F" {...line} />
        <path d="M134 68l12 28-10 4-9-29Z" fill="#E5694F" {...line} /><path d="M137 78l8-3M141 87l8-3" stroke="#FFE3A6" strokeWidth={2.6} />
        <path d="M136 100l-1 5M140 99v5M144 97l1 5" stroke={INK} strokeWidth={1.6} strokeLinecap="round" />
      </>
    ),
  },
  'pet-holt': {
    sky: ['#6A6F9C', '#C98F7E'],
    art: (
      <>
        <path d="M0 74Q20 34 80 30T160 70V120H0Z" fill="#6E8A56" {...line} />
        <path d="M22 100C26 58 52 44 80 44S134 58 138 100Z" fill="#7A5638" {...line} />
        <path d="M64 100V76a16 16 0 0 1 32 0V100Z" fill={WOOD} {...line} /><path d="M75 100V62M86 100V62" stroke={WOOD_DARK} strokeWidth={1.4} /><circle cx={91} cy={84} r={1.9} fill={INK} />
        <circle cx={116} cy={78} r={20} fill="#FFE08A" opacity={0.25} /><circle cx={116} cy={78} r={9.5} fill="#FFD877" {...line} /><path d="M106.5 78h19M116 68.5v19" stroke={INK} strokeWidth={1.6} />
        <path d="M80 44C70 60 44 58 34 98M80 44C96 58 126 52 134 96M58 50Q44 74 50 100" fill="none" stroke={WOOD_DARK} strokeWidth={5} strokeLinecap="round" />
        <path d="M0 100h160v20H0Z" fill="#4F8D92" /><path d="M20 108q12-3 24 0M100 111q14-3 28 0" stroke="#fff" strokeWidth={2} opacity={0.5} fill="none" strokeLinecap="round" />
      </>
    ),
  },
  'pet-holdfasts': {
    sky: ['#3F93A0', '#1F5F74'],
    art: (
      <>
        <path d="M20 0 44 0 24 120H-10ZM84 0h22l-6 120H62Z" fill="#fff" opacity={0.09} />
        <path d="M0 100q30-12 70-5t90-3V120H0Z" fill="#E2C792" />
        <Frond x={40} y={100} h={44} lean={-4} color="#7DB56A" /><Frond x={80} y={99} h={82} lean={2} /><Frond x={120} y={98} h={26} lean={6} color="#A5CF7B" />
        {[40, 80, 120].map((x) => <path key={x} d={`M${x - 10} 104q3-9 10-6 8-3 10 6Z`} fill="#8C5F38" {...line} />)}
        <circle cx={100} cy={34} r={3} fill="#fff" opacity={0.5} /><circle cx={106} cy={22} r={2} fill="#fff" opacity={0.5} /><Shell x={146} y={108} s={0.7} />
      </>
    ),
  },
  'pet-pockets': {
    sky: ['#D6EBC9', '#F3F9E6'],
    art: (
      <>
        <path d="M0 80q40-8 80-2t80-4V120H0Z" fill="#E6CE9E" />
        <Rock x={112} y={94} s={1.5} />
        <path d="M34 96C28 72 46 62 62 62S96 72 90 96Q62 104 34 96Z" fill="#F1E3C6" {...line} />
        <path d="M62 62V99M33 84Q62 91 91 84" fill="none" stroke={INK} strokeWidth={6} /><path d="M62 62V99M33 84Q62 91 91 84" fill="none" stroke="#6FA35B" strokeWidth={3.4} />
        <path d="M62 62C48 42 36 54 62 62 88 54 78 42 62 62Z" fill="#6FA35B" {...line} />
        <Frond x={14} y={112} h={34} lean={-10} /><Shell x={24} y={112} s={0.6} color="#CDB6E4" />
      </>
    ),
  },
  'pet-rituals': {
    sky: ['#1F2B52', '#41508A'],
    art: (
      <>
        {[[22, 20], [48, 34], [78, 14], [116, 28], [142, 16]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={1.6} fill="#fff" opacity={0.85} />)}
        <Water color="#24406C" y={72} light="#9FB6E6" />
        <path d="M56 86v26M104 86v26" stroke="#FFD877" strokeWidth={9} strokeLinecap="round" opacity={0.28} />
        <Lantern x={56} y={66} r={16} /><Lantern x={104} y={66} r={16} />
        <path d="M66 82q14 9 28 0" fill="none" stroke="#6FA35B" strokeWidth={3.2} strokeLinecap="round" />
      </>
    ),
  },
  'pet-journal': {
    sky: ['#F5E2B8', '#FBF3DE'],
    art: (
      <>
        <Water color="#8FBFAE" y={76} />
        {[12, 24, 34, 48, 116, 128, 138, 150].map((x, i) => (
          <g key={x}><path d={`M${x} 118Q${x + 3} 74 ${x + (i % 2 ? 5 : -4)} ${36 + (i % 3) * 9}`} fill="none" stroke="#6E8A46" strokeWidth={3} strokeLinecap="round" /><ellipse cx={x + (i % 2 ? 5 : -4)} cy={36 + (i % 3) * 9} rx={3.4} ry={9} fill="#9A6A3C" stroke={INK} strokeWidth={1.2} /></g>
        ))}
        <path d="M44 92 60 76h48l12 14-14 12H56Z" fill="#C9C4BC" {...line} />
        <path d="M66 83h28M64 89h36M66 95h20" stroke="#5C5650" strokeWidth={1.8} strokeLinecap="round" /><path d="M100 72l8 16" stroke={INK} strokeWidth={4.6} strokeLinecap="round" /><path d="M100 72l7 14" stroke="#F3E3C2" strokeWidth={2.4} strokeLinecap="round" />
      </>
    ),
  },
  'pet-loom': {
    sky: ['#E3D3EE', '#F8EFF6'],
    art: (
      <>
        <path d="M0 98q40-8 80-3t80-3V120H0Z" fill="#E6CE9E" />
        {[54, 62, 70, 78, 86, 94, 102].map((x) => <path key={x} d={`M${x} 26V92`} stroke="#A99B86" strokeWidth={1.6} />)}
        <path d="M48 58q30 4 60 0V90H48Z" fill="#6FA35B" {...line} />
        <path d="M48 66q30 4 60 0M48 82q30 3 60 0" stroke="#A5CF7B" strokeWidth={3.6} fill="none" /><path d="M48 74q30 4 60 0" stroke="#F1B8A2" strokeWidth={3.6} fill="none" />
        <path d="M42 20V104M114 20V104M36 24h84M36 94h84" stroke={INK} strokeWidth={7.4} strokeLinecap="round" /><path d="M42 20V104M114 20V104M36 24h84M36 94h84" stroke={WOOD} strokeWidth={4.6} strokeLinecap="round" />
        <circle cx={136} cy={102} r={9} fill="#6FA35B" {...line} /><path d="M129 99q8-4 13 2M130 106q7 1 12-6" stroke="#355B35" strokeWidth={1.4} fill="none" />
      </>
    ),
  },
  'pet-almanac': {
    sky: ['#CFE6D8', '#F0F7EC'],
    art: (
      <>
        <Water color="#7CC3C4" y={74} />
        <Rock x={72} y={112} s={1.9} />
        <path d="M72 60Q52 48 30 56V86q22-7 42 4 20-11 42-4V56Q92 48 72 60Z" fill="#FFF9EC" {...line} /><path d="M72 60V90" {...line} />
        <Shell x={51} y={76} s={0.7} /><path d="M84 66q10-5 20-3M84 74q10-5 20-3M84 82q6-3 12-3" stroke="#8C8478" strokeWidth={1.7} fill="none" strokeLinecap="round" />
        <path transform="translate(132 92) scale(1.15)" d="M0-13 4-4 14-4 6 2 10 12 0 6-10 12-6 2-14-4-4-4Z" fill="#E98A6B" {...line} />
      </>
    ),
  },
};

/** Decorative: the tile's own text names the place. */
export function PlaceArt({ module, icon, className }: { module: string; icon: string; className?: string }): ReactNode {
  const place = Object.prototype.hasOwnProperty.call(PLACES, module) ? PLACES[module] : undefined;
  const id = `pc-sky-${module}`;
  const [top, foot] = place?.sky ?? ['#A9DAD8', '#E5F4F0'];
  return (
    <svg className={className} viewBox="0 0 160 120" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid slice">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={top} /><stop offset="1" stopColor={foot} /></linearGradient></defs>
      <path d="M0 0h160v120H0Z" fill={`url(#${id})`} />
      {place?.art ?? (
        <>
          <Water color="#7CC3C4" y={84} />
          <Frond x={16} y={120} h={86} lean={-4} /><Frond x={146} y={120} h={80} lean={3} />
          <text x={80} y={72} fontSize={42} textAnchor="middle">{icon}</text>
        </>
      )}
    </svg>
  );
}

export const DRAWN_PLACES: readonly string[] = Object.keys(PLACES);
