// The twelve primitives (spec 4.9). Every shape is drawn in its own frame, centred on (0,0) inside about
// -30..30, and only ever uses the brush it is handed, so one palette swap recolours a whole item.
import type { ReactNode } from 'react';
import type { PrimitiveId } from '../types';

export interface Brush {
  /** main fill: a colour, or url(#pattern) */
  f: string;
  /** main colour, never a pattern */
  a: string;
  /** second colour */
  g: string;
  /** outline and dark detail */
  d: string;
  /** soft highlight */
  e: string;
  /** outline width in local units */
  sw: number;
}

const n = (v: number): number => Math.round(v * 100) / 100;
const line = (b: Brush) => ({ stroke: b.d, strokeWidth: b.sw, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const });
const thin = (b: Brush, k = 0.6) => ({ fill: 'none', stroke: b.d, strokeWidth: n(b.sw * k), strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const });
const shine = (b: Brush, k = 1) => ({ fill: 'none', stroke: b.e, strokeWidth: n(b.sw * k), strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const });

/** A thick stroked line with an outline: ropes, stems, handles. */
function Cord({ b, d, w, fill, twist }: { b: Brush; d: string; w: number; fill?: string; twist?: boolean }): ReactNode {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={b.d} strokeWidth={n(w + b.sw * 1.6)} />
      <path d={d} stroke={fill ?? b.a} strokeWidth={w} />
      {twist && <path d={d} stroke={b.g} strokeWidth={n(w * 0.8)} strokeDasharray={`${n(w * 0.5)} ${n(w * 0.95)}`} strokeLinecap="butt" />}
    </g>
  );
}

function star(points: number, outer: number, inner: number, soft = 0.5): string {
  const pt = (r: number, i: number): [number, number] => {
    const t = (Math.PI * i) / points - Math.PI / 2;
    return [n(Math.cos(t) * r), n(Math.sin(t) * r)];
  };
  let d = '';
  for (let i = 0; i < points; i++) {
    const tip = pt(outer, i * 2);
    const prev = pt(inner, i * 2 - 1);
    const next = pt(inner, i * 2 + 1);
    const l = pt(outer * (1 - soft * 0.16), i * 2 - 0.26);
    const r = pt(outer * (1 - soft * 0.16), i * 2 + 0.26);
    d += `${i === 0 ? `M${prev[0]} ${prev[1]}` : ''}L${l[0]} ${l[1]}Q${tip[0]} ${tip[1]} ${r[0]} ${r[1]}L${next[0]} ${next[1]}`;
  }
  return `${d}Z`;
}

/** A closed scalloped outline around an ellipse. */
function frill(rx: number, ry: number, bumps: number, puff = 1.16): string {
  let d = '';
  for (let i = 0; i <= bumps; i++) {
    const t = (2 * Math.PI * i) / bumps;
    const x = n(Math.cos(t) * rx);
    const y = n(Math.sin(t) * ry);
    if (i === 0) { d = `M${x} ${y}`; continue; }
    const m = (2 * Math.PI * (i - 0.5)) / bumps;
    d += `Q${n(Math.cos(m) * rx * puff * 1.08)} ${n(Math.sin(m) * ry * puff * 1.08)} ${x} ${y}`;
  }
  return `${d}Z`;
}

/** A ribbed fan opening upward from (0, y0). */
function fan(r: number, y0: number, spread: number, ribs: number): { d: string; rays: [number, number][] } {
  const a0 = -90 - spread / 2;
  const step = spread / ribs;
  const at = (deg: number, rad: number): [number, number] => [n(Math.cos((deg * Math.PI) / 180) * rad), n(y0 + Math.sin((deg * Math.PI) / 180) * rad)];
  const start = at(a0, r);
  let d = `M-5 ${y0}L${start[0]} ${start[1]}`;
  const rays: [number, number][] = [];
  for (let i = 0; i < ribs; i++) {
    const end = at(a0 + step * (i + 1), r);
    const c = at(a0 + step * (i + 0.5), r * 1.14);
    d += `Q${c[0]} ${c[1]} ${end[0]} ${end[1]}`;
    if (i < ribs - 1) rays.push(at(a0 + step * (i + 1), r * 0.92));
  }
  return { d: `${d}L5 ${y0}Q0 ${y0 + 4} -5 ${y0}Z`, rays };
}

type Shape = (b: Brush) => ReactNode;

const plank: Shape[] = [
  // 0 board
  (b) => (
    <g>
      <rect x={-30} y={-7} width={60} height={14} rx={3.5} fill={b.f} {...line(b)} />
      <path d="M-24 -1.5H4M10 -1.5H22M-20 3H-6M2 3H24" {...thin(b, 0.45)} opacity={0.55} />
      <path d="M-25 -4.4H18" {...shine(b, 0.7)} opacity={0.8} />
    </g>
  ),
  // 1 weathered board with a knot
  (b) => (
    <g>
      <path d="M-30 -5Q-27 -8.5 -20 -7.6L8 -8.6Q22 -8 29 -6.4L30 2L27.4 4L29 7Q12 9 -6 7.8L-28 8.4L-26.4 4L-30 1.6Z" fill={b.f} {...line(b)} />
      <ellipse cx={9} cy={0} rx={5} ry={3} {...thin(b, 0.6)} />
      <ellipse cx={9} cy={0} rx={1.8} ry={1} fill={b.d} />
      <path d="M-24 -1Q-10 -3.4 2 -1.4M-22 3.6Q-8 2.4 3 3.4M16 -3Q22 -2 26 -2.6M16 3.4Q20 3 24 3.6" {...thin(b, 0.45)} opacity={0.6} />
    </g>
  ),
  // 2 short post
  (b) => (
    <g>
      <path d="M-9 -22V24Q0 30 9 24V-22Z" fill={b.f} {...line(b)} />
      <path d="M-3.4 -14V14M3.6 -8V20" {...thin(b, 0.45)} opacity={0.55} />
      <ellipse cx={0} cy={-22} rx={9} ry={4.4} fill={b.g} {...line(b)} />
      <ellipse cx={0} cy={-22} rx={4} ry={1.7} {...thin(b, 0.45)} />
    </g>
  ),
  // 3 forked branch
  (b) => (
    <g>
      <Cord b={b} w={7} fill={b.a} d="M0 28Q-2 14 0 4Q-3 -8 -17 -22" />
      <Cord b={b} w={6} fill={b.a} d="M0 6Q6 -8 19 -18" />
      <path d="M0 28Q-2 14 0 4Q-3 -8 -17 -22M0 6Q6 -8 19 -18" fill="none" stroke={b.a} strokeWidth={6.4} strokeLinecap="round" />
      <path d="M-1.6 22Q-3 12 -1.4 4Q-4 -8 -15 -19" {...shine(b, 0.7)} opacity={0.75} />
      <path d="M1.6 16V8M-8 -9L-5 -6" {...thin(b, 0.5)} />
    </g>
  ),
  // 4 root arch
  (b) => (
    <g>
      <path d="M-30 28Q-26 20 -27 8Q-28 -27 0 -27Q28 -27 27 8Q26 20 30 28L15 28Q18 18 16 6Q14 -13 0 -13Q-14 -13 -16 6Q-18 18 -15 28Z" fill={b.f} {...line(b)} />
      <path d="M-22 10Q-22 -20 -2 -21M22 12Q21 -6 14 -14M-22 22Q-21 17 -21.4 14" {...thin(b, 0.45)} opacity={0.6} />
      <path d="M-11 -19.6Q-2 -24 8 -20.6" {...shine(b, 0.8)} />
    </g>
  ),
];

const rope: Shape[] = [
  (b) => <Cord b={b} w={5} d="M-28 0H28" twist />,
  (b) => <Cord b={b} w={5} d="M-28 -11Q0 20 28 -11" twist />,
  // 2 coil
  (b) => (
    <g>
      {[11, 3, -5].map((y) => (
        <g key={y}>
          <ellipse cx={0} cy={y} rx={24} ry={9} fill={b.a} {...line(b)} />
          <path d={`M-20 ${y + 5}l4 -3M-11 ${y + 7.6}l4 -3.4M-1 ${y + 8.4}l4 -3.6M9 ${y + 7.6}l4 -3.4M17 ${y + 5}l3.6 -3`} {...thin(b, 0.5)} />
        </g>
      ))}
      <ellipse cx={0} cy={-6.4} rx={11} ry={3.8} fill={b.g} {...line(b)} />
    </g>
  ),
  // 3 knot
  (b) => (
    <g>
      <Cord b={b} w={5.4} d="M-28 6Q-10 10 2 2Q14 -8 4 -11Q-7 -12 -7 0Q-7 10 6 11" fill={b.a} />
      <Cord b={b} w={5.4} d="M28 -4Q12 -9 0 0Q-13 9 -4 12Q7 13 8 1Q8 -8 -4 -9" fill={b.g} />
      <path d="M-26 6Q-18 8 -12 6.6M26 -4Q20 -6 14 -5" {...shine(b, 0.6)} />
    </g>
  ),
  // 4 net patch
  (b) => (
    <g>
      <path d="M-28 -18Q0 -10 28 -18Q25 4 16 20Q0 26 -16 20Q-25 4 -28 -18Z" fill={b.g} fillOpacity={0.28} />
      <g fill="none" stroke={b.d} strokeWidth={n(b.sw * 1.25)} strokeLinecap="round">
        <path d="M-28 -18L-3 23M-17 -15.4L9 22M-5 -14L18 15M7 -14L23 4M28 -18L3 23M17 -15.4L-9 22M5 -14L-18 15M-7 -14L-23 4" />
      </g>
      <g fill="none" stroke={b.a} strokeWidth={n(b.sw * 0.6)} strokeLinecap="round">
        <path d="M-28 -18L-3 23M-17 -15.4L9 22M-5 -14L18 15M7 -14L23 4M28 -18L3 23M17 -15.4L-9 22M5 -14L-18 15M-7 -14L-23 4" />
      </g>
      <Cord b={b} w={3.4} d="M-28 -18Q0 -10 28 -18" />
    </g>
  ),
  // 5 closed ring with four bands
  (b) => (
    <g>
      <circle r={20.5} fill="none" stroke={b.d} strokeWidth={n(12 + b.sw * 2)} />
      <circle r={20.5} fill="none" stroke={b.a} strokeWidth={12} />
      <circle r={20.5} fill="none" stroke={b.g} strokeWidth={12} strokeDasharray="10 22.2" strokeDashoffset={5} />
      <path d="M-18.6 -13.4Q-13 -21 -5 -22.6" {...shine(b, 1)} />
    </g>
  ),
];

function oneBulb(b: Brush, x: number, y: number, r: number, key?: number): ReactNode {
  return (
    <g key={key} transform={`translate(${x} ${y})`}>
      <path d={`M${n(-r * 0.3)} ${n(-r * 1.36)}Q${n(-r * 0.3)} ${n(-r * 0.96)} ${n(-r * 0.62)} ${n(-r * 0.76)}A${r} ${r} 0 1 0 ${n(r * 0.62)} ${n(-r * 0.76)}Q${n(r * 0.3)} ${n(-r * 0.96)} ${n(r * 0.3)} ${n(-r * 1.36)}Z`} fill={b.f} {...line(b)} />
      <path d={`M${n(-r * 0.58)} ${n(r * 0.1)}Q${n(-r * 0.56)} ${n(-r * 0.4)} ${n(-r * 0.14)} ${n(-r * 0.56)}`} {...shine(b, 1.1)} />
    </g>
  );
}

const bulb: Shape[] = [
  // 0 single kelp bulb on a stipe
  (b) => (
    <g>
      <Cord b={b} w={3.4} d="M0 -30Q2 -22 0 -14" fill={b.g} />
      {oneBulb(b, 0, 9, 17)}
      <path d="M8 18Q13 13 13 7" {...thin(b, 0.6)} opacity={0.4} />
    </g>
  ),
  // 1 cluster of three
  (b) => (
    <g>
      <Cord b={b} w={3} d="M0 -28Q-2 -16 -14 -8M0 -28Q2 -16 14 -10M0 -28V0" fill={b.g} />
      {oneBulb(b, -14, 3, 9.6)}
      {oneBulb(b, 15, 0, 8.6)}
      {oneBulb(b, 0, 16, 11)}
    </g>
  ),
  // 2 garland of five
  (b) => (
    <g>
      <Cord b={b} w={2.8} d="M-29 -13Q0 9 29 -13" fill={b.g} />
      {([[-23, 0, 5.4], [-12, 7, 6], [0, 10, 6.6], [12, 7, 6], [23, 0, 5.4]] as const).map(([x, y, r], i) => oneBulb(b, x, y, r, i))}
    </g>
  ),
  // 3 dome lamp
  (b) => (
    <g>
      <path d="M-6 8H6L8 21H-8Z" fill={b.g} {...line(b)} />
      <path d="M-22 9Q-22 -22 0 -22Q22 -22 22 9Q0 15 -22 9Z" fill={b.f} {...line(b)} />
      <path d="M-15 3Q-15 -11 -5 -15.6" {...shine(b, 1.1)} />
      <path d="M-13 21.4H13" {...line(b)} strokeWidth={n(b.sw * 1.6)} />
    </g>
  ),
];

const cushion: Shape[] = [
  // 0 round
  (b) => (
    <g>
      <path d="M-29 2Q-29 -16 0 -16Q29 -16 29 2Q29 17 0 17Q-29 17 -29 2Z" fill={b.f} {...line(b)} />
      <path d="M-28 5Q-18 12 0 12Q18 12 28 5" {...thin(b, 0.6)} opacity={0.5} />
      <ellipse cx={0} cy={-2} rx={3.2} ry={2} fill={b.g} {...line(b)} strokeWidth={n(b.sw * 0.7)} />
      <path d="M-6 -4Q-12 -8 -18 -7M6 -4Q12 -8 18 -7" {...thin(b, 0.5)} opacity={0.55} />
      <path d="M-22 -3Q-16 -11 -6 -12" {...shine(b, 1)} />
    </g>
  ),
  // 1 square
  (b) => (
    <g>
      <path d="M-25 -22Q0 -15 25 -22Q19 0 25 22Q0 16 -25 22Q-19 0 -25 -22Z" fill={b.f} {...line(b)} />
      <path d="M-17 -13Q0 -9 17 -13" {...shine(b, 1)} />
      <path d="M-24 -21l5 5M24 -21l-5 5M-24 21l5 -5M24 21l-5 -5" {...thin(b, 0.6)} opacity={0.6} />
    </g>
  ),
  // 2 bolster
  (b) => (
    <g>
      <path d="M-23 -12H23Q30 -12 30 0Q30 12 23 12H-23Q-30 12 -30 0Q-30 -12 -23 -12Z" fill={b.f} {...line(b)} />
      <ellipse cx={-23} cy={0} rx={6.4} ry={11.6} fill={b.g} {...line(b)} />
      <path d="M-23 -5V5M-26 0H-20M16 -11.4Q20 0 16 11.4" {...thin(b, 0.55)} opacity={0.65} />
      <path d="M-13 -7.4H10" {...shine(b, 1)} />
    </g>
  ),
  // 3 frilled
  (b) => (
    <g>
      <path d={frill(27, 16.6, 15)} fill={b.g} {...line(b)} />
      <ellipse cx={0} cy={-1} rx={21.6} ry={12.4} fill={b.f} {...line(b)} strokeWidth={n(b.sw * 0.8)} />
      <path d="M-15 -4Q-10 -9.6 0 -10" {...shine(b, 1)} />
    </g>
  ),
  // 4 pouf
  (b) => (
    <g>
      <path d="M-26 -8Q-30 6 -24 16Q0 25 24 16Q30 6 26 -8Z" fill={b.f} {...line(b)} />
      <path d="M-12 -2Q-16 9 -11 19M0 0V21M12 -2Q16 9 11 19" {...thin(b, 0.6)} opacity={0.6} />
      <ellipse cx={0} cy={-9} rx={26} ry={9.6} fill={b.g} {...line(b)} />
      <path d="M-18 -10Q-12 -14.6 -2 -15" {...shine(b, 1)} />
    </g>
  ),
];

const fringe = (b: Brush, x: number, h: number, dir: 1 | -1): ReactNode => {
  const rows: string[] = [];
  for (let y = -h + 2; y <= h - 2; y += 4) rows.push(`M${x} ${n(y)}h${dir * 5}`);
  return <path d={rows.join('')} {...line(b)} fill="none" strokeWidth={n(b.sw * 0.9)} />;
};

const rug: Shape[] = [
  // 0 oval
  (b) => (
    <g>
      <ellipse cx={0} cy={0} rx={30} ry={15.5} fill={b.g} {...line(b)} />
      <ellipse cx={0} cy={0} rx={23.4} ry={11} {...thin(b, 0.7)} fill={b.f} />
      <ellipse cx={0} cy={0} rx={12} ry={5} {...shine(b, 0.9)} />
    </g>
  ),
  // 1 fringed rectangle
  (b) => (
    <g>
      {fringe(b, -25, 15, -1)}
      {fringe(b, 25, 15, 1)}
      <rect x={-25} y={-15.5} width={50} height={31} rx={2} fill={b.f} {...line(b)} />
      <path d="M-20 -11.4H20V11.4H-20Z" {...shine(b, 0.8)} />
      <path d="M-25 -15.5V15.5M25 -15.5V15.5" stroke={b.g} strokeWidth={n(b.sw * 1.4)} strokeLinecap="butt" />
    </g>
  ),
  // 2 five-arm star
  (b) => (
    <g>
      <path d={star(5, 30, 13.4)} fill={b.f} {...line(b)} />
      <path d={star(5, 19, 8)} {...shine(b, 0.9)} />
      {[0, 1, 2, 3, 4].map((i) => {
        const t = (2 * Math.PI * i) / 5 - Math.PI / 2;
        return [10, 16, 22].map((r) => <circle key={`${i}${r}`} cx={n(Math.cos(t) * r)} cy={n(Math.sin(t) * r)} r={r === 22 ? 1.1 : 1.5} fill={b.g} />);
      })}
      <circle cx={0} cy={0} r={2.6} fill={b.g} />
    </g>
  ),
  // 3 round woven mat
  (b) => (
    <g>
      <circle r={28.5} fill={b.f} {...line(b)} />
      {[22, 15.4, 8.8].map((r, i) => <circle key={r} r={r} {...thin(b, 0.5)} fill={i % 2 ? b.a : b.g} />)}
      {[25.2, 18.6, 12].map((r) => <circle key={r} r={r} {...thin(b, 0.55)} strokeDasharray="3 3.4" opacity={0.6} />)}
      <circle r={3} {...thin(b, 0.5)} fill={b.e} />
    </g>
  ),
  // 4 runner
  (b) => (
    <g>
      {fringe(b, -26, 8, -1)}
      {fringe(b, 26, 8, 1)}
      <rect x={-26} y={-9} width={52} height={18} rx={1.6} fill={b.f} {...line(b)} />
      <path d="M-22 -5.6H22M-22 5.6H22" {...shine(b, 0.8)} />
    </g>
  ),
];

const shelf: Shape[] = [
  // 0 ledge with brackets
  (b) => (
    <g>
      <path d="M-22 -1V12Q-15 10 -13 -1ZM22 -1V12Q15 10 13 -1Z" fill={b.g} {...line(b)} />
      <rect x={-30} y={-8} width={60} height={8.4} rx={2.4} fill={b.f} {...line(b)} />
      <path d="M-25 -5.2H14" {...shine(b, 0.8)} />
    </g>
  ),
  // 1 two tiers
  (b) => (
    <g>
      <path d="M-23 -26V26M23 -26V26" {...line(b)} strokeWidth={n(b.sw * 2.4)} />
      <path d="M-23 -26V26M23 -26V26" fill="none" stroke={b.g} strokeWidth={n(b.sw * 1)} strokeLinecap="round" />
      <rect x={-28} y={-8} width={56} height={7.4} rx={2} fill={b.f} {...line(b)} />
      <rect x={-28} y={17} width={56} height={7.4} rx={2} fill={b.f} {...line(b)} />
      <path d="M-23 -5.4H12M-23 19.6H12" {...shine(b, 0.8)} />
    </g>
  ),
  // 2 crate
  (b) => (
    <g>
      <rect x={-27} y={-19} width={54} height={38} rx={3} fill={b.d} />
      {[-19, -6, 7].map((y) => <rect key={y} x={-27} y={y} width={54} height={11.4} rx={2} fill={b.f} {...line(b)} />)}
      <path d="M-19 -19V18.4M19 -19V18.4" {...line(b)} strokeWidth={n(b.sw * 2.6)} />
      <path d="M-19 -18V17.6M19 -18V17.6" fill="none" stroke={b.g} strokeWidth={n(b.sw * 1.2)} strokeLinecap="round" />
    </g>
  ),
  // 3 stool or table
  (b) => (
    <g>
      <Cord b={b} w={5} d="M-14 -6L-20 19M14 -6L20 19" fill={b.g} />
      <path d="M-17 8H17" {...line(b)} />
      <path d="M-26 -12Q-26 -20 0 -20Q26 -20 26 -12Q26 -4 0 -4Q-26 -4 -26 -12Z" fill={b.f} {...line(b)} />
      <path d="M-18 -13.6Q-10 -16.6 4 -16.6" {...shine(b, 0.9)} />
    </g>
  ),
  // 4 frame
  (b) => (
    <g>
      <path d="M-28 -28H28V28H-28ZM-20 -20V20H20V-20Z" fillRule="evenodd" fill={b.f} {...line(b)} />
      <rect x={-20} y={-20} width={40} height={40} rx={1} fill={b.g} fillOpacity={0.45} {...line(b)} />
      <path d="M-28 -28L-20 -20M28 -28L20 -20M-28 28L-20 20M28 28L20 20" {...thin(b, 0.6)} />
      <path d="M-24 -10V-24H-8" {...shine(b, 0.8)} />
    </g>
  ),
];

function blade(b: Brush, d: string, key: number, fill: string): ReactNode {
  return <path key={key} d={d} fill={fill} {...line(b)} />;
}

const plant: Shape[] = [
  // 0 kelp frond
  (b) => (
    <g>
      <Cord b={b} w={2.6} d="M1 30Q-6 16 0 4Q6 -8 0 -27" fill={b.g} />
      {blade(b, 'M-3 17Q-15 16 -20 6Q-8 4 -3 17Z', 0, b.f)}
      {blade(b, 'M0 7Q13 7 19 -4Q6 -7 0 7Z', 1, b.f)}
      {blade(b, 'M3 -5Q-9 -6 -14 -17Q-1 -18 3 -5Z', 2, b.f)}
      {blade(b, 'M2 -14Q11 -15 14 -25Q3 -26 2 -14Z', 3, b.f)}
      {blade(b, 'M0 -21Q-7 -24 -4 -31Q3 -30 0 -21Z', 4, b.f)}
      <path d="M-7 13L-14 8.6M4 4L13 -1.6M-1 -8.6L-9 -14.4" {...shine(b, 0.7)} />
    </g>
  ),
  // 1 eelgrass tuft
  (b) => (
    <g>
      {blade(b, 'M-6 24Q-22 6 -20 -18Q-10 0 0 24Z', 0, b.g)}
      {blade(b, 'M4 24Q22 8 21 -14Q10 2 -1 24Z', 1, b.g)}
      {blade(b, 'M-5 24Q-12 -4 -4 -28Q2 -4 3 24Z', 2, b.f)}
      {blade(b, 'M0 24Q4 0 14 -22Q14 4 7 24Z', 3, b.f)}
      <path d="M-3 16Q-5 -2 -3.4 -14M5 16Q8 2 11 -8" {...shine(b, 0.7)} />
      <path d="M-13 24.4H13" {...line(b)} />
    </g>
  ),
  // 2 anemone
  (b) => (
    <g>
      {[-58, -36, -14, 14, 36, 58].map((deg) => (
        <path key={deg} transform={`translate(0 -2) rotate(${deg})`} d="M-3.4 0Q-4.6 -17 0 -24Q4.6 -17 3.4 0Z" fill={b.g} {...line(b)} />
      ))}
      {[-25, 0, 25].map((deg) => (
        <path key={deg} transform={`translate(0 0) rotate(${deg})`} d="M-3.4 0Q-4.6 -15 0 -21Q4.6 -15 3.4 0Z" fill={b.g} {...line(b)} />
      ))}
      <path d="M-17 -3Q0 5 17 -3Q13 8 19 23Q0 28 -19 23Q-13 8 -17 -3Z" fill={b.f} {...line(b)} />
      <path d="M-10 6Q-10 13 -13 19M0 9V21M10 6Q10 13 13 19" {...thin(b, 0.55)} opacity={0.5} />
      <path d="M-12 2Q-4 5 4 5" {...shine(b, 0.9)} />
    </g>
  ),
  // 3 coralline fan
  (b) => (
    <g>
      <path d="M0 28Q-4 18 -12 12Q-30 6 -27 -10Q-24 -24 -12 -20Q-6 -32 5 -26Q18 -30 22 -17Q32 -8 24 4Q16 14 9 14Q3 18 0 28Z" fill={b.f} {...line(b)} />
      <path d="M0 26Q0 8 -2 -18M-1 12Q-10 2 -18 -8M-1 6Q-8 -6 -9 -16M0 10Q10 2 17 -8M0 2Q6 -8 8 -18" {...line(b)} fill="none" stroke={b.g} />
      <path d="M-22 -10Q-20 -17 -14 -16M0 -23Q4 -24 7 -22" {...shine(b, 0.9)} />
    </g>
  ),
  // 4 sprout in a barnacle pot
  (b) => (
    <g>
      <Cord b={b} w={2.4} d="M0 4Q-1 -8 1 -17" fill={b.g} />
      {blade(b, 'M0 -8Q-14 -8 -16 -21Q-2 -21 0 -8Z', 0, b.g)}
      {blade(b, 'M1 -14Q12 -13 16 -26Q2 -28 1 -14Z', 1, b.g)}
      <path d="M-11 2H11L18 25Q0 30 -18 25Z" fill={b.f} {...line(b)} />
      <ellipse cx={0} cy={2} rx={11} ry={3.6} fill={b.d} />
      <path d="M-6 7L-9.4 24M0.4 7.6V25.6M6.4 7L10 24" {...thin(b, 0.6)} opacity={0.6} />
    </g>
  ),
  // 5 moss
  (b) => (
    <g>
      <path d="M-28 11Q-31 1 -21 0Q-19 -9 -8 -7Q0 -14 8 -7Q19 -9 21 0Q31 1 28 11Q0 15 -28 11Z" fill={b.f} {...line(b)} />
      <path d="M-18 5l2 -3M-9 0l2 -3M0 4l2 -3M9 -1l2 -3M17 5l2 -3M-4 8l2 -2.4M10 8l2 -2.4" {...thin(b, 0.6)} opacity={0.7} />
      <path d="M-15 -3Q-10 -5 -7 -4M2 -8Q5 -8 7 -5.4" {...shine(b, 0.9)} />
    </g>
  ),
];

const SCALLOP = fan(38, 20, 118, 7);

const shell: Shape[] = [
  // 0 scallop
  (b) => (
    <g>
      <path d="M-11 21H11L7 15H-7Z" fill={b.g} {...line(b)} />
      <path d={SCALLOP.d} fill={b.f} {...line(b)} />
      {SCALLOP.rays.map(([x, y]) => <path key={x} d={`M${n(x * 0.12)} 15L${x} ${y}`} stroke={b.g} strokeWidth={n(b.sw * 1.1)} strokeLinecap="round" />)}
      <path d="M-21 -4Q-18 -10 -13 -13" {...shine(b, 1)} />
    </g>
  ),
  // 1 whelk spiral
  (b) => (
    <g>
      <path d="M-3 -29Q3 -24 7 -17Q19 -13 19 2Q18 17 3 29Q-1 22 -7 17Q-21 12 -20 -2Q-18 -12 -9 -16Q-7 -23 -3 -29Z" fill={b.f} {...line(b)} />
      <path d="M-9 -16Q0 -12 7 -17M-15 -9Q0 -1 15 -10M-20 2Q-2 10 18 -2" {...thin(b, 0.8)} />
      <path d="M2 9Q13 7 15 3Q14 14 4 23Q6 15 2 9Z" fill={b.g} {...line(b)} strokeWidth={n(b.sw * 0.8)} />
      <path d="M-13 -2Q-13 -5 -10 -7M-6 -17Q-5 -20 -3.4 -22" {...shine(b, 1)} />
    </g>
  ),
  // 2 limpet cone
  (b) => (
    <g>
      <path d="M-27 14Q-16 2 -3 -17Q0 -20 3 -17Q16 2 27 14Q0 24 -27 14Z" fill={b.f} {...line(b)} />
      <path d="M-1.6 -14L-15 14M0 -14L-5 17M0.6 -14L6 17M1.8 -14L16 14" stroke={b.g} strokeWidth={n(b.sw * 1.2)} strokeLinecap="round" />
      <path d="M-18 9Q0 15 18 9" {...thin(b, 0.55)} opacity={0.55} />
      <path d="M-14 2Q-9 -4 -6 -9" {...shine(b, 1)} />
    </g>
  ),
  // 3 clam half
  (b) => (
    <g>
      <path d="M-28 5Q-27 -18 2 -19Q29 -18 28 4Q22 19 0 19Q-22 19 -28 5Z" fill={b.f} {...line(b)} />
      <path d="M-23 5Q-20 -11 2 -12Q23 -11 23 4M-16 6Q-13 -4 3 -5Q16 -4 17 5M-9 8Q-6 3 3 2.4Q10 3 11 7" stroke={b.g} strokeWidth={n(b.sw * 1.1)} fill="none" strokeLinecap="round" />
      <path d="M-21 -3Q-17 -11 -8 -14" {...shine(b, 1.1)} />
    </g>
  ),
  // 4 pearly oval
  (b) => (
    <g>
      <path d="M-23 6Q-23 -13 -2 -16Q20 -17 23 -2Q24 14 4 16Q-20 18 -23 6Z" fill={b.f} {...line(b)} />
      <path d="M-14 8Q0 13 15 5" fill="none" stroke={b.g} strokeWidth={n(b.sw * 1.6)} strokeLinecap="round" />
      <path d="M-15 -1Q-12 -9 -3 -10.6" {...shine(b, 1.6)} />
    </g>
  ),
  // 5 empty urchin test
  (b) => (
    <g>
      <path d="M-25 4Q-24 -20 0 -21Q24 -20 25 4Q22 19 0 20Q-22 19 -25 4Z" fill={b.f} {...line(b)} />
      <ellipse cx={0} cy={-15.4} rx={5.6} ry={2.6} fill={b.d} />
      {([[-17, 0.62], [-8.6, 0.86], [0, 1], [8.6, 0.86], [17, 0.62]] as const).map(([x, k]) => (
        <g key={x} fill={b.g}>
          {[-8, -2, 4, 10].map((y, i) => <circle key={y} cx={n(x * (0.62 + i * 0.13))} cy={y + (1 - k) * 6} r={1.5} />)}
        </g>
      ))}
      <path d="M-18 -7Q-14 -14 -9 -16" {...shine(b, 1)} />
    </g>
  ),
  // 6 sand dollar
  (b) => (
    <g>
      <circle r={25} fill={b.f} {...line(b)} />
      {[0, 72, 144, 216, 288].map((deg) => (
        <path key={deg} transform={`rotate(${deg})`} d="M0 -3Q-5.4 -11 0 -18Q5.4 -11 0 -3Z" {...thin(b, 0.6)} fill={b.g} />
      ))}
      <circle r={1.6} fill={b.d} />
      <path d="M-19 -7Q-16 -15 -9 -18.6" {...shine(b, 1)} />
    </g>
  ),
];

const PEBBLE = 'M-24 5Q-26 -9 -11 -15Q6 -21 19 -11Q28 -2 23 9Q16 18 -3 17Q-20 17 -24 5Z';

const stone: Shape[] = [
  // 0 smooth pebble
  (b) => (
    <g>
      <path d={PEBBLE} fill={b.f} {...line(b)} />
      <path d="M-16 11Q2 15 18 7" fill="none" stroke={b.g} strokeWidth={n(b.sw * 1.4)} strokeLinecap="round" opacity={0.9} />
      <path d="M-16 -3Q-12 -10 -2 -12" {...shine(b, 1.3)} />
    </g>
  ),
  // 1 flat skipper
  (b) => (
    <g>
      <path d="M-28 1Q-24 -9 0 -10Q25 -10 28 0Q25 9 0 10Q-24 10 -28 1Z" fill={b.f} {...line(b)} />
      <path d="M-22 4Q0 9 23 3" fill="none" stroke={b.g} strokeWidth={n(b.sw * 1.2)} strokeLinecap="round" />
      <path d="M-19 -3Q-10 -6.4 2 -6.4" {...shine(b, 1.1)} />
    </g>
  ),
  // 2 speckled lump
  (b) => (
    <g>
      <path d="M-23 8Q-27 -6 -15 -14Q-7 -22 7 -18Q22 -15 24 0Q25 14 10 18Q-16 21 -23 8Z" fill={b.f} {...line(b)} />
      {([[-13, -2, 1.6], [-6, -11, 1.2], [2, -4, 2], [11, -9, 1.4], [15, 3, 1.7], [4, 8, 1.4], [-9, 9, 1.8], [-2, 14, 1], [9, 13, 1.2], [-17, 5, 1], [-5, 3, 1]] as const).map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill={i % 3 === 0 ? b.d : b.g} />
      ))}
      <path d="M-17 -5Q-13 -12 -6 -15" {...shine(b, 1.1)} />
    </g>
  ),
  // 3 heart-ish
  (b) => (
    <g>
      <path d="M-2 21Q-22 9 -23 -6Q-22 -19 -10 -19Q-2 -18 1 -11Q6 -18 14 -17Q24 -14 22 -1Q19 11 -2 21Z" fill={b.f} {...line(b)} />
      <path d="M1 -11Q0 -7 -1 -5M-6 13Q8 9 15 -2" fill="none" stroke={b.g} strokeWidth={n(b.sw * 1.2)} strokeLinecap="round" />
      <path d="M-17 -5Q-17 -12 -11 -13" {...shine(b, 1.3)} />
    </g>
  ),
  // 4 striped
  (b) => (
    <g>
      <path d={PEBBLE} fill={b.f} {...line(b)} />
      <path d="M-20 -8Q-2 -2 21 -9M-23.4 1Q-2 8 24 0M-20 10Q-2 14 18 11" fill="none" stroke={b.g} strokeWidth={n(b.sw * 1.7)} strokeLinecap="round" />
      <path d={PEBBLE} fill="none" {...line(b)} />
      <path d="M-13 -9.6Q-7 -13.6 0 -14" {...shine(b, 1)} />
    </g>
  ),
  // 5 cairn of three
  (b) => (
    <g>
      <path d="M-22 21Q-23 9 -8 8L10 7.6Q22 9 22 19Q20 27 0 27Q-20 27 -22 21Z" fill={b.f} {...line(b)} />
      <path d="M-15 3Q-16 -8 -3 -8.4Q15 -9 15 0Q15 8 1 8.4Q-14 9 -15 3Z" fill={b.g} {...line(b)} />
      <path d="M-9 -13Q-10 -24 1 -24.6Q11 -24 11 -15Q10 -8 1 -8Q-8 -8 -9 -13Z" fill={b.f} {...line(b)} />
      <path d="M-15 16Q-12 12.6 -5 12.4M-9 -1Q-7 -4 -2 -4.2M-4 -17Q-3 -20 1 -20.6" {...shine(b, 1)} />
    </g>
  ),
  // 6 one pale band
  (b) => (
    <g>
      <path d={PEBBLE} fill={b.f} {...line(b)} />
      <path d="M-12 -14.6Q-3 0 -9 16.6" fill="none" stroke={b.g} strokeWidth={n(b.sw * 1.9)} />
      <path d={PEBBLE} fill="none" {...line(b)} />
      <path d="M2 -14Q9 -14 14 -10" {...shine(b, 1.1)} />
    </g>
  ),
];

const glass: Shape[] = [
  // 0 sea-glass shard
  (b) => (
    <g>
      <path d="M-21 9Q-25 1 -15 -9Q-7 -19 3 -17Q19 -14 22 -4Q24 5 13 13Q3 21 -10 18Q-18 16 -21 9Z" fill={b.f} {...line(b)} />
      <path d="M-12 10Q-4 14 8 8Q15 3 15 -3" fill="none" stroke={b.g} strokeWidth={n(b.sw * 1.6)} strokeLinecap="round" opacity={0.8} />
      <path d="M-13 -1Q-7 -10 1 -11" {...shine(b, 1.5)} />
    </g>
  ),
  // 1 bottle
  (b) => (
    <g>
      <path d="M-4.6 -22V-13Q-13 -9 -13 -1V25Q-13 29 -9 29H9Q13 29 13 25V-1Q13 -9 4.6 -13V-22Z" fill={b.f} {...line(b)} />
      <rect x={-5.6} y={-30} width={11.2} height={9} rx={2.2} fill={b.g} {...line(b)} />
      <path d="M-7.6 21V1Q-7 -4 -3.4 -6.4" {...shine(b, 1.4)} />
      <path d="M8 8V22" {...thin(b, 0.6)} opacity={0.35} />
    </g>
  ),
  // 2 netted float
  (b) => (
    <g>
      <circle cx={0} cy={3} r={22} fill={b.f} {...line(b)} />
      <path d="M-12 -6Q-8 -13 0 -14" {...shine(b, 1.7)} />
      <path d="M-14 -14Q-2 2 -13 21M14 -14Q2 2 13 21M-22 5Q0 13 22 5M-18 -8Q0 -1 18 -8M0 -19V25" fill="none" stroke={b.g} strokeWidth={n(b.sw * 0.95)} strokeLinecap="round" />
      <circle cx={0} cy={3} r={22} fill="none" {...line(b)} />
      <Cord b={b} w={2.6} d="M0 -19Q-9 -29 0 -29Q9 -29 0 -19" fill={b.g} />
    </g>
  ),
  // 3 bead
  (b) => (
    <g>
      <circle r={19} fill={b.f} {...line(b)} />
      <path d="M-9 11Q2 16 11 8" fill="none" stroke={b.g} strokeWidth={n(b.sw * 1.6)} strokeLinecap="round" />
      <ellipse cx={1} cy={-1} rx={4.6} ry={5.6} fill={b.d} />
      <ellipse cx={2} cy={-0.4} rx={2.4} ry={3.6} fill={b.e} opacity={0.85} />
      <path d="M-12.4 -2Q-11 -10.6 -3 -12.6" {...shine(b, 1.4)} />
    </g>
  ),
  // 4 jar
  (b) => (
    <g>
      <path d="M-15 -17Q-20 -12 -20 -6V20Q-20 26 -14 26H14Q20 26 20 20V-6Q20 -12 15 -17Z" fill={b.f} fillOpacity={0.62} {...line(b)} />
      <rect x={-16.6} y={-26} width={33.2} height={9.6} rx={3} fill={b.g} {...line(b)} />
      <path d="M-13.6 17V-4Q-13 -8 -10 -10" {...shine(b, 1.4)} />
      <path d="M-11 -22.6H6" {...shine(b, 0.7)} />
    </g>
  ),
];

const QUILL = 'M0 24Q-13 10 -9 -10Q-6 -24 4 -30Q11 -16 9 0Q7 14 0 24Z';

const feather: Shape[] = [
  (b) => (
    <g>
      <path d={QUILL} fill={b.f} {...line(b)} />
      <path d="M-10 -2L-3 1M-9 8L-2 10M9 -4L3 -1M8 6L3 8" {...thin(b, 0.7)} />
      <path d="M-1 30Q1 6 3 -24" {...line(b)} fill="none" />
      <path d="M-5 -8Q-4 -17 1 -22" {...shine(b, 1)} />
    </g>
  ),
  // 1 down tuft
  (b) => (
    <g>
      <path d={`${frill(16, 17, 9, 1.24)}`} transform="translate(0 -5)" fill={b.f} {...line(b)} />
      <path d="M0 28Q-1 14 0 -8M-1 6Q-8 2 -10 -6M0 4Q7 0 9 -8M0 -2Q-4 -8 -4 -13M0 -2Q4 -8 4 -14" {...thin(b, 0.75)} />
      <path d="M-11 -12Q-8 -17 -4 -18" {...shine(b, 1)} />
    </g>
  ),
  // 2 barred
  (b) => (
    <g>
      <path d={QUILL} fill={b.f} {...line(b)} />
      <path d="M-8.4 -9Q0 -5 9.6 -9M-9.6 1Q0 5 9 1M-7.4 11Q0 14 6.4 11M-4.6 -19Q2 -15 8 -19" fill="none" stroke={b.g} strokeWidth={n(b.sw * 1.6)} strokeLinecap="butt" />
      <path d={QUILL} fill="none" {...line(b)} />
      <path d="M-1 30Q1 6 3 -24" {...line(b)} fill="none" />
    </g>
  ),
  // 3 crossed pair
  (b) => (
    <g>
      <g transform="rotate(34) scale(.86)">
        <path d={QUILL} fill={b.g} {...line(b)} />
        <path d="M-1 30Q1 6 3 -24" {...line(b)} fill="none" />
      </g>
      <g transform="rotate(-34) scale(-.86 .86)">
        <path d={QUILL} fill={b.f} {...line(b)} />
        <path d="M-1 30Q1 6 3 -24" {...line(b)} fill="none" />
        <path d="M-5 -8Q-4 -17 1 -22" {...shine(b, 1)} />
      </g>
    </g>
  ),
];

const disc = (b: Brush): ReactNode => (
  <g>
    <circle r={21} fill={b.f} {...line(b)} />
    <circle r={14.6} {...thin(b, 0.6)} fill={b.g} fillOpacity={0.55} />
    <path d="M-17 -5Q-14 -14 -5 -17" {...shine(b, 1.2)} />
  </g>
);

const button: Shape[] = [
  (b) => <g>{disc(b)}<circle cx={-5} cy={0} r={2.6} fill={b.d} /><circle cx={5} cy={0} r={2.6} fill={b.d} /></g>,
  (b) => (
    <g>
      {disc(b)}
      {([[-4.6, -4.6], [4.6, -4.6], [-4.6, 4.6], [4.6, 4.6]] as const).map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r={2.4} fill={b.d} />)}
    </g>
  ),
  // 2 toggle
  (b) => (
    <g>
      <path d="M-27 0Q-24 -9 0 -10Q24 -9 27 0Q24 9 0 10Q-24 9 -27 0Z" fill={b.f} {...line(b)} />
      <path d="M-4 -10V10M4 -10V10" {...line(b)} stroke={b.g} strokeWidth={n(b.sw * 1.5)} />
      <path d="M-20 -3Q-15 -6 -9 -6.4" {...shine(b, 1.1)} />
    </g>
  ),
  // 3 cork disc
  (b) => (
    <g>
      <path d="M-24 -6V8Q-24 17 0 17Q24 17 24 8V-6Z" fill={b.f} {...line(b)} />
      <ellipse cx={0} cy={-6} rx={24} ry={9.6} fill={b.g} {...line(b)} />
      <ellipse cx={0} cy={-6} rx={5} ry={2.2} fill={b.d} />
      <path d="M-15 7h2M-6 11h2M6 8h2M15 6h2M11 12.6h2" {...thin(b, 0.9)} opacity={0.6} />
    </g>
  ),
  // 4 plain token
  (b) => <g>{disc(b)}</g>,
  // 5 small bell
  (b) => (
    <g>
      <circle cx={0} cy={18} r={5} fill={b.d} />
      <path d="M-19 14Q-13 10 -13 -4Q-12 -18 0 -18Q12 -18 13 -4Q13 10 19 14Q0 21 -19 14Z" fill={b.f} {...line(b)} />
      <path d="M-15 9.6Q0 15 15 9.6" fill="none" stroke={b.g} strokeWidth={n(b.sw * 1.5)} strokeLinecap="round" />
      <path d="M-7 0Q-7 -10 -1 -12.4" {...shine(b, 1.3)} />
      <circle cx={0} cy={-22} r={4.2} fill="none" {...line(b)} />
    </g>
  ),
];

export const PRIMITIVES: Readonly<Record<PrimitiveId, readonly Shape[]>> = {
  plank, rope, bulb, cushion, rug, shelf, plant, shell, stone, glass, feather, button,
};

export function drawPrimitive(p: PrimitiveId, v: number, brush: Brush): ReactNode {
  const shapes = PRIMITIVES[p];
  const shape = shapes?.[v] ?? shapes?.[0];
  return shape ? shape(brush) : null;
}
