// The rooms themselves, drawn in code (spec 6.1). One cell is 20 units; every colour is a den variable from holt.css.
import { memo, type ReactNode } from 'react';
import type { TimeOfDay } from '../logic/otters';
import type { RoomKey } from '../types';

const line = { stroke: 'var(--h-outline)', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

function Pebbles({ at }: { at: readonly (readonly [x: number, y: number, r: number])[] }) {
  return (
    <>
      {at.map(([x, y, r], i) => (
        <ellipse key={i} cx={x} cy={y} rx={r * 1.25} ry={r} fill={`var(--h-pebble${i % 2 ? '-2' : ''})`} transform={`rotate(${(i * 37) % 50 - 25} ${x} ${y})`} />
      ))}
    </>
  );
}

function Planks({ x, w }: { x: number; w: number }) {
  const mid = x + w / 2;
  const seams = Array.from({ length: Math.floor(w / 24) }, (_, i) => x + 24 * (i + 1) - 4).filter((s) => s < x + w - 4);
  return (
    <g>
      <rect x={x} y={120} width={w} height={20} fill="var(--h-floor)" />
      <rect x={x} y={120} width={w} height={2.4} fill="var(--h-floor-3)" />
      <path d={`M${x} 129.5H${x + w}`} stroke="var(--h-floor-2)" strokeWidth={0.9} />
      <path d={seams.map((s, i) => (i % 2 ? `M${s} 122.4L${s + (s - mid) * 0.03} 129.5` : `M${s} 129.5L${s + (s - mid) * 0.07} 140`)).join('')} stroke="var(--h-floor-2)" strokeWidth={1.1} fill="none" />
      <path d={seams.map((s) => `M${s - 14} 126.2h6M${s - 8} 135.6h8`).join('')} stroke="var(--h-floor-3)" strokeWidth={0.8} strokeLinecap="round" />
      <rect x={x} y={117.4} width={w} height={2.8} fill="var(--h-wood-2)" opacity={0.55} />
    </g>
  );
}

/** A driftwood board on rope brackets. `y` is where things stand. */
function Shelf({ x, y, w }: { x: number; y: number; w: number }) {
  return (
    <g>
      {[x + 7, x + w - 7].map((at) => (
        <path key={at} d={`M${at - 3.4} ${y - 1}l3.4 12l3.4 -12`} fill="none" stroke="var(--h-rope-2)" strokeWidth={1.7} strokeLinejoin="round" />
      ))}
      <path d={`M${x + 2.4} ${y + 0.5}Q${x + w * 0.3} ${y - 0.7} ${x + w * 0.5} ${y + 0.2}T${x + w - 2} ${y + 0.3}Q${x + w - 0.4} ${y + 2.6} ${x + w - 2.8} ${y + 4.4}Q${x + w * 0.7} ${y + 5.2} ${x + w * 0.45} ${y + 4.6}T${x + 2.2} ${y + 4.6}Q${x - 0.2} ${y + 2.6} ${x + 2.4} ${y + 0.5}Z`} fill="var(--h-wood)" {...line} strokeWidth={1} />
      <path d={`M${x + 6} ${y + 1.9}h${w * 0.3}M${x + w * 0.55} ${y + 2.6}h${w * 0.25}`} stroke="var(--h-wood-3)" strokeWidth={0.9} strokeLinecap="round" />
      <circle cx={x + w * 0.47} cy={y + 2.2} r={0.9} fill="var(--h-wood-2)" />
    </g>
  );
}

function Window({ cx, cy, tod }: { cx: number; cy: number; tod: TimeOfDay }) {
  return (
    <g>
      {tod === 'night' && <circle cx={cx} cy={cy} r={24} fill="var(--h-glow)" opacity={0.22} />}
      <circle cx={cx} cy={cy} r={17.4} fill="var(--h-wood)" {...line} strokeWidth={1.2} />
      <circle cx={cx} cy={cy} r={13} fill="var(--h-sky)" />
      {tod === 'night' ? (
        <>
          <path d={`M${cx + 5} ${cy - 8}a6.4 6.4 0 1 0 3 8.6a5.2 5.2 0 1 1 -3 -8.6z`} fill="var(--h-sky-2)" />
          <g fill="var(--h-sky-2)"><circle cx={cx - 7} cy={cy - 5} r={0.8} /><circle cx={cx - 4} cy={cy + 1} r={0.6} /><circle cx={cx - 9} cy={cy + 1} r={0.5} /></g>
        </>
      ) : <circle cx={cx + (tod === 'dawn' ? -4 : 4)} cy={cy + (tod === 'day' ? -5 : 2)} r={4.4} fill="var(--h-sky-2)" />}
      <path d={`M${cx - 12.2} ${cy + 4.5}q4 -2.6 8 0t8 0t8.4 0a13 13 0 0 1 -24.4 0z`} fill="var(--h-water)" />
      <path d={`M${cx - 6} ${cy + 8.6}h5M${cx + 2} ${cy + 7.4}h4.5`} stroke="var(--h-foam)" strokeWidth={0.8} strokeLinecap="round" />
      <path d={`M${cx} ${cy - 13}V${cy + 13}M${cx - 13} ${cy}H${cx + 13}`} stroke="var(--h-wood)" strokeWidth={2} />
      <circle cx={cx} cy={cy} r={13} fill="none" stroke="var(--h-outline)" strokeWidth={1} />
      <path d={`M${cx - 15} ${cy - 5}q1 -5 4.4 -8M${cx + 9} ${cy + 13.4}q4 -2 5.4 -6`} stroke="var(--h-wood-3)" strokeWidth={1.2} fill="none" strokeLinecap="round" />
    </g>
  );
}

function Tendrils({ at }: { at: readonly (readonly [x: number, length: number])[] }) {
  return (
    <>
      {at.map(([x, length], i) => (
        <path key={x} d={`M${x} 0q${i % 2 ? 3 : -3} ${length * 0.4} 0 ${length * 0.7}t${i % 2 ? -2 : 2} ${length * 0.3}`} fill="none" stroke="var(--h-root)" strokeWidth={2.2} strokeLinecap="round" />
      ))}
    </>
  );
}

function NookArt({ mirror, tod }: { mirror: boolean; tod: TimeOfDay }) {
  const x = (n: number) => (mirror ? 120 - n : n);
  return (
    <svg viewBox="0 0 120 140" preserveAspectRatio="none" aria-hidden="true">
      <rect width={120} height={140} fill="var(--h-earth-2)" />
      <path d="M0 130V20Q1 1 20 0H100Q119 1 120 20V130Z" fill="var(--h-wall)" />
      <path d="M0 96Q30 90 58 95T120 92V122H0Z" fill="var(--h-wall-2)" />
      <Pebbles at={[[x(52), 14, 2.6], [x(76), 26, 1.8], [x(108), 12, 2.4], [x(12), 84, 2.8], [x(46), 78, 1.7], [x(96), 88, 2.3], [x(70), 104, 2], [x(28), 106, 1.6], [x(112), 76, 1.6]]} />
      <path d={`M${x(60)} 84q4 -2 8 0M${x(36)} 90q3 -1.6 6 0M${x(100)} 108q4 -2 7 0`} stroke="var(--h-pebble)" strokeWidth={1} fill="none" strokeLinecap="round" />
      <Tendrils at={[[x(4), 24], [x(10), 13], [x(114), 19]]} />
      <Window cx={x(20)} cy={40} tod={tod} />
      <Shelf x={mirror ? 0 : 60} y={56.5} w={60} />
      <Planks x={0} w={120} />
      <Pebbles at={[[x(5), 119, 2.6], [x(10), 120, 1.7]]} />
    </svg>
  );
}

function CommonsArt({ tod }: { tod: TimeOfDay }) {
  return (
    <svg viewBox="0 0 240 140" preserveAspectRatio="none" aria-hidden="true">
      <rect width={240} height={140} fill="var(--h-earth-2)" />
      <path d="M56 130V0H222Q239 1 240 18V130Z" fill="var(--h-wall)" />
      <path d="M58 98Q92 90 128 96T200 93T240 95V122H58Z" fill="var(--h-wall-2)" />
      <Pebbles at={[[72, 12, 2.4], [70, 52, 2], [76, 88, 2.8], [104, 90, 1.7], [140, 100, 2.3], [170, 50, 2.6], [172, 12, 1.8], [168, 86, 1.9], [196, 78, 2.6], [226, 88, 2], [214, 106, 1.6], [234, 72, 1.8], [118, 108, 1.7]]} />
      <path d="M92 104q4 -2 8 0M150 88q4 -2 8 0M204 96q4 -2 7 0M184 108q3 -1.6 6 0" stroke="var(--h-pebble)" strokeWidth={1} fill="none" strokeLinecap="round" />
      {/* the Mouth: the den's own front door, half under water */}
      <path d="M0 140V26Q2 6 24 5Q48 5 55 24Q61 42 58 78V140Z" fill="var(--h-cave)" />
      <circle cx={26} cy={tod === 'day' ? 34 : 60} r={8.5} fill="var(--h-sky-2)" opacity={0.92} />
      <path d="M0 84q9 -8 20 -5t18 -2t19 4v24H0z" fill="var(--h-water)" opacity={0.45} />
      <path d="M6 88h9M30 92h12M14 97h8" stroke="var(--h-foam)" strokeWidth={1} strokeLinecap="round" opacity={0.8} />
      <path d="M0 26Q2 6 24 5Q48 5 55 24Q61 42 58 78V140H66V0H0Z" fill="var(--h-earth)" />
      <path d="M0 26Q2 6 24 5Q48 5 55 24Q61 42 58 78V122" fill="none" stroke="var(--h-root)" strokeWidth={4} strokeLinecap="round" />
      <path d="M10 9q6 -2 9 -1M50 17q5 5 6 14M58 58q1 9 0 18" fill="none" stroke="var(--h-root-2)" strokeWidth={1.3} strokeLinecap="round" />
      <path d="M12 7q2 9 -1 15M34 5q-3 8 0 13" fill="none" stroke="var(--h-moss)" strokeWidth={1.6} strokeLinecap="round" />
      <Tendrils at={[[74, 14], [78, 8], [234, 20], [228, 11]]} />
      <Shelf x={80} y={36.5} w={80} />
      {/* a shelf somebody is still thinking about */}
      <g fill="none" stroke="var(--h-chalk)" strokeWidth={1.3} strokeLinecap="round" strokeDasharray="4 3" opacity={0.85}>
        <path d="M82 77h76M82 81h76M82 77v4M158 77v4M88 82q4 7 9 0M143 82q4 7 9 0" />
        <path d="M118 66h4M120 64v4" strokeDasharray="none" />
      </g>
      {/* the blanket rail */}
      <path d="M181 23.4Q210 20.6 239 23.4" fill="none" stroke="var(--h-outline)" strokeWidth={5} strokeLinecap="round" />
      <path d="M181 23.4Q210 20.6 239 23.4" fill="none" stroke="var(--h-wood)" strokeWidth={3.2} strokeLinecap="round" />
      {[190, 210, 230].map((x) => (
        <g key={x}><circle cx={x} cy={24} r={2.6} fill="var(--h-wood-3)" {...line} strokeWidth={0.9} /><path d={`M${x - 2.6} 21.5v-6.5M${x + 2.6} 21.5v-6.5`} stroke="var(--h-rope-2)" strokeWidth={1.1} /></g>
      ))}
      <Planks x={62} w={178} />
      {/* the edge of the floor, where the water starts */}
      <path d="M57 116q4 -2 8 0l1 24h-10z" fill="var(--h-wood-2)" {...line} strokeWidth={1} />
      <path d="M59 121q2 -1 4 0M59 127q2 -1 4 0" stroke="var(--h-rope)" strokeWidth={1.6} fill="none" />
    </svg>
  );
}

export const RoomArt = memo(function RoomArt({ room, tod }: { room: RoomKey; tod: TimeOfDay }) {
  return room === 'commons' ? <CommonsArt tod={tod} /> : <NookArt mirror={room === 'east'} tod={tod} />;
});

/** The near water of the Mouth, in front of whatever floats there: things sit in it, not on it. */
export const MouthWater = memo(function MouthWater() {
  return (
    <svg viewBox="0 0 240 140" preserveAspectRatio="none" aria-hidden="true" style={{ zIndex: 85 }}>
      <clipPath id="holt-mouth"><path d="M0 100H58V140H0Z" /></clipPath>
      <g clipPath="url(#holt-mouth)">
        <g className="holt-ripple">
          <path d="M-10 118q6 -3.4 12 0t12 0t12 0t12 0t12 0t12 0t12 0V142H-10Z" fill="var(--h-water-2)" opacity={0.72} />
          <path d="M-10 118q6 -3.4 12 0t12 0t12 0t12 0t12 0t12 0t12 0" fill="none" stroke="var(--h-foam)" strokeWidth={1.3} opacity={0.85} />
          <path d="M4 127h9M26 131h12M12 135h6" stroke="var(--h-foam)" strokeWidth={1} strokeLinecap="round" opacity={0.5} />
        </g>
      </g>
    </svg>
  );
});

/** The bank the den is dug into: packed earth, stones and root threads, with moss along the top. */
export const Earth = memo(function Earth() {
  return (
    <svg aria-hidden="true" className="absolute inset-0 size-full">
      <defs>
        <pattern id="holt-earth" width={180} height={150} patternUnits="userSpaceOnUse">
          <rect width={180} height={150} fill="var(--h-earth-2)" />
          <path d="M0 40Q40 28 92 40T180 36V96Q130 108 84 96T0 100Z" fill="var(--h-earth)" opacity={0.35} />
          <Pebbles at={[[24, 30, 4], [70, 62, 3], [128, 22, 5], [158, 84, 3.6], [42, 112, 5], [104, 128, 3], [150, 134, 4]]} />
          <path d="M88 0q-8 22 4 40t-6 36M4 70q18 6 30 -2t26 4M140 50q12 10 8 24t10 24" fill="none" stroke="var(--h-root)" strokeWidth={2} strokeLinecap="round" opacity={0.6} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#holt-earth)" />
    </svg>
  );
});

/** Roots, roof and beam around the three rooms of the overview: 13 by 16.5 cells. */
export const DenShell = memo(function DenShell() {
  return (
    <svg viewBox="0 0 260 330" preserveAspectRatio="none" aria-hidden="true" className="holt-abs" style={{ width: '100%', height: '100%' }}>
      <path d="M0 330V58Q18 22 62 14T150 8T226 20Q252 30 260 62V330Z" fill="var(--h-earth)" />
      <path d="M0 58Q18 22 62 14T150 8T226 20Q252 30 260 62V46Q250 14 214 8T120 2T36 10Q6 22 0 44Z" fill="var(--h-moss)" />
      <g fill="none" stroke="var(--h-moss)" strokeWidth={2} strokeLinecap="round"><path d="M22 20q-2 -7 -6 -9M26 18q0 -8 3 -11M196 6q0 -4 3 -6M201 7q3 -4 6 -4M240 24q3 -6 8 -7" /></g>
      <g fill="none" stroke="var(--h-root)" strokeLinecap="round">
        <path d="M0 74Q30 32 84 26T176 24T260 72" strokeWidth={5} />
        <path d="M112 26Q126 34 130 60M150 25Q136 36 131 62" strokeWidth={4} />
        <path d="M34 42Q14 58 6 92M228 40Q248 58 255 96" strokeWidth={3} />
      </g>
      <path d="M40 34q18 -7 34 -7M166 25q18 0 34 6M124 34q3 8 4 16" fill="none" stroke="var(--h-root-2)" strokeWidth={1.4} strokeLinecap="round" />
      <Pebbles at={[[14, 40, 3], [98, 17, 2.4], [178, 14, 2.6], [246, 44, 3], [132, 100, 2], [128, 140, 2.2]]} />
      <rect x={0} y={170} width={260} height={10} fill="var(--h-wood)" />
      <path d="M0 170.6H260M0 179.4H260" stroke="var(--h-outline)" strokeWidth={1.2} />
      <path d="M12 174h40M80 176h52M160 173.6h34M212 176h36" stroke="var(--h-wood-3)" strokeWidth={1.1} strokeLinecap="round" />
      {[4, 130, 256].map((x) => <path key={x} d={`M${x - 3} 169.5v11M${x} 169.5v11M${x + 3} 169.5v11`} stroke="var(--h-rope)" strokeWidth={1.8} />)}
      <rect x={0} y={319} width={260} height={11} fill="var(--h-earth-2)" />
      <Pebbles at={[[20, 324, 2.4], [70, 326, 1.8], [150, 324, 2.6], [220, 325, 2]]} />
    </svg>
  );
});

export function CrateArt({ open }: { open: boolean }): ReactNode {
  return (
    <svg viewBox="0 0 60 50" aria-hidden="true" width="100%" height="100%" style={{ overflow: 'visible' }}>
      <ellipse cx={30} cy={47} rx={27} ry={2.6} fill="var(--h-outline)" opacity={0.2} />
      <g fill="var(--h-wood)" {...line}>
        <rect x={6} y={18} width={48} height={28} rx={2.5} />
        <path d="M6 27.4H54M6 36.6H54" strokeWidth={1.1} />
      </g>
      <path d="M12 23h14M34 32h13M12 41.6h16" stroke="var(--h-wood-3)" strokeWidth={1.4} strokeLinecap="round" />
      <g style={{ transition: 'transform .35s cubic-bezier(.3,1.4,.5,1)', transform: open ? 'translate(4px,-15px) rotate(14deg)' : 'none', transformOrigin: '54px 18px' }}>
        <rect x={3.5} y={11} width={53} height={8} rx={2.5} fill="var(--h-wood-3)" {...line} />
      </g>
      {!open && (
        <g fill="none" stroke="var(--h-rope)" strokeWidth={3.2} strokeLinecap="round">
          <path d="M30 11V46M6 30H54" /><path d="M30 11q-11 -10 -12 -4t12 4q11 -10 12 -4t-12 4" strokeWidth={2.6} />
        </g>
      )}
    </svg>
  );
}

/** A pennant in the partner's colour with the round of their bib on it. */
export function FlagArt({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 24 28" width="100%" height="100%" aria-hidden="true" style={{ overflow: 'visible' }}>
      <path d="M3 2V27" stroke="var(--h-wood-2)" strokeWidth={2.4} strokeLinecap="round" />
      <g className="holt-flag">
        <path d="M4 3Q13 1 22 6Q17 10 21 15Q12 15.5 4 14Z" fill={color} stroke="var(--h-outline)" strokeWidth={1.3} strokeLinejoin="round" />
        <g fill="var(--h-flag-ink)"><ellipse cx={11.2} cy={10.3} rx={2.7} ry={2.1} /><circle cx={7.9} cy={7.9} r={1.1} /><circle cx={11.1} cy={6.3} r={1.15} /><circle cx={14.3} cy={7.4} r={1.1} /></g>
      </g>
    </svg>
  );
}
