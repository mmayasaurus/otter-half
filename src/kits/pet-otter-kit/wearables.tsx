// The wearables: two per slot, and the two welcome gifts (a bow for the head, a key for the neck), drawn from a small set of shared shapes. Each `render` draws in its
// slot's local frame with the anchor at (0,0) — see SLOT_ANCHOR in rig/geometry.ts — and follows every pose
// and stage for free because it is a child of the rig part it sits on.
//
// Rules the table test enforces: nothing outside the `face` slot paints inside the face-safe box; `face`
// items are see-through (strokes up to 2 units, fills at 25% opacity or less); `hides` never names `face`.
// Tint: where an item takes a goods-kit variant colour, its comment says which shape.
import type { ReactNode } from 'react';
import { ART, darken } from './palette';
import type { WearSlot, WearableDef, WearableId } from './types';

const INK = ART.ink;
const line = { stroke: INK, strokeWidth: 1.2, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

// ---- shared shapes ------------------------------------------------------------------------------------

/** A kelp frond: a leaf from (0,0) to (len,0) with a midrib. */
function Frond({ len, w = 5, fill = ART.kelpBlade, rib = ART.kelpStalk, transform }: { len: number; w?: number; fill?: string; rib?: string; transform?: string }) {
  return (
    <g transform={transform}>
      <path d={`M0 0 Q${len * 0.45} ${-w} ${len} 0 Q${len * 0.45} ${w} 0 0Z`} fill={fill} {...line} stroke={darken(fill, 0.35)} />
      <path d={`M1 0 L${len - 2} 0`} stroke={rib} strokeWidth={0.9} strokeLinecap="round" fill="none" />
    </g>
  );
}

function Bead({ x, y, r = 2.6, fill }: { x: number; y: number; r?: number; fill: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={fill} {...line} strokeWidth={0.9} />
      <circle cx={x - r * 0.3} cy={y - r * 0.3} r={r * 0.28} fill={ART.glint} opacity={0.7} />
    </g>
  );
}

/** A rope band between two points with twist marks. */
function Rope({ x1, y1, x2, y2, w = 5, fill = ART.rope }: { x1: number; y1: number; x2: number; y2: number; w?: number; fill?: string }) {
  const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 4));
  const marks: ReactNode[] = [];
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const x = x1 + (x2 - x1) * t;
    const y = y1 + (y2 - y1) * t;
    marks.push(<path key={i} d={`M${x - 1.2} ${y - w * 0.36} L${x + 1.2} ${y + w * 0.36}`} stroke={ART.ropeShade} strokeWidth={0.9} strokeLinecap="round" />);
  }
  return (
    <g>
      <path d={`M${x1} ${y1} L${x2} ${y2}`} stroke={INK} strokeWidth={w + 1.6} strokeLinecap="round" />
      <path d={`M${x1} ${y1} L${x2} ${y2}`} stroke={fill} strokeWidth={w} strokeLinecap="round" />
      {marks}
    </g>
  );
}

/** A ribbed shell fan: hinge at (0,0), opening upward with radius r over `spread` degrees. */
function ShellFan({ r, spread = 150, ribs = 6, fill = ART.shellPink, shade = ART.shellPinkShade }: { r: number; spread?: number; ribs?: number; fill?: string; shade?: string }) {
  const a0 = (-90 - spread / 2) * (Math.PI / 180);
  const step = (spread / ribs) * (Math.PI / 180);
  let d = 'M0 0';
  const ribLines: ReactNode[] = [];
  for (let i = 0; i < ribs; i++) {
    const a = a0 + step * i;
    const b = a + step;
    const m = a + step / 2;
    const p = [Math.cos(a) * r, Math.sin(a) * r];
    const q = [Math.cos(b) * r, Math.sin(b) * r];
    const c = [Math.cos(m) * r * 1.14, Math.sin(m) * r * 1.14];
    d += `${i === 0 ? `L${p[0]!.toFixed(1)} ${p[1]!.toFixed(1)}` : ''}Q${c[0]!.toFixed(1)} ${c[1]!.toFixed(1)} ${q[0]!.toFixed(1)} ${q[1]!.toFixed(1)}`;
    if (i > 0) ribLines.push(<path key={i} d={`M0 0L${(p[0]! * 0.94).toFixed(1)} ${(p[1]! * 0.94).toFixed(1)}`} stroke={shade} strokeWidth={1} strokeLinecap="round" />);
  }
  return (
    <g>
      <path d={`${d}Z`} fill={fill} {...line} />
      {ribLines}
    </g>
  );
}

/** A kelp-bulb lantern: a round float with a warm glow. */
function Bulb({ x, y, r, glow = true, fill = ART.lantern }: { x: number; y: number; r: number; glow?: boolean; fill?: string }) {
  return (
    <g>
      {glow && <circle cx={x} cy={y} r={r * 1.55} fill={fill} opacity={0.25} />}
      <circle cx={x} cy={y} r={r} fill={fill} {...line} />
      <path d={`M${x - r * 0.45} ${y - r * 0.25} Q${x - r * 0.3} ${y - r * 0.62} ${x + r * 0.1} ${y - r * 0.6}`} stroke={ART.glint} strokeWidth={1.1} strokeLinecap="round" fill="none" opacity={0.85} />
    </g>
  );
}

function Strap({ d, fill = ART.leather, w = 4 }: { d: string; fill?: string; w?: number }) {
  return (
    <g fill="none" strokeLinecap="round">
      <path d={d} stroke={INK} strokeWidth={w + 1.6} />
      <path d={d} stroke={fill} strokeWidth={w} />
    </g>
  );
}

// ---- the catalog --------------------------------------------------------------------------------------

const def = (d: WearableDef): WearableDef => d;

const LIST: WearableDef[] = [
  // head ---------------------------------------------------------------------------------------------
  def({
    id: 'hat-limpet', slot: 'head', name: 'Limpet Cap', bbox: [-19, -17, 38, 25],
    // tint: the shell cone
    render: ({ tint }) => {
      const fill = tint ?? ART.shellPink;
      return (
        <g>
          <path d="M-18 6 Q-12 -4 0 -16 Q12 -4 18 6 Q0 11 -18 6Z" fill={fill} {...line} />
          <path d="M0 -16 L-10 7 M0 -16 L-3.5 8.4 M0 -16 L3.5 8.4 M0 -16 L10 7" stroke={darken(fill, 0.22)} strokeWidth={1} strokeLinecap="round" fill="none" />
          <path d="M-13 1.5 Q0 5.5 13 1.5" stroke={darken(fill, 0.22)} strokeWidth={1} fill="none" strokeLinecap="round" />
          <circle cx={0} cy={-15.2} r={1.5} fill={ART.cream} {...line} strokeWidth={0.8} />
        </g>
      );
    },
  }),
  def({
    id: 'crown-seagrass', slot: 'head', name: 'Seagrass Crown', bbox: [-27, -17, 54, 26],
    // tint: the three little bulbs
    render: ({ tint }) => (
      <g>
        <Frond len={13} w={3.6} transform="translate(-9 -3) rotate(-112)" />
        <Frond len={16} w={4} transform="translate(0 -5) rotate(-90)" />
        <Frond len={13} w={3.6} transform="translate(9 -3) rotate(-68)" />
        <path d="M-25 7 Q0 -11 25 7" stroke={darken(ART.kelpStalk, 0.35)} strokeWidth={6.6} strokeLinecap="round" fill="none" />
        <path d="M-25 7 Q0 -11 25 7" stroke={ART.kelpStalk} strokeWidth={5} strokeLinecap="round" fill="none" />
        <path d="M-19 2.2 l3 -3.4 M-11 -1.6 l2.4 -3.6 M-2 -3.6 l1 -4 M7 -2.6 l-0.6 -4 M15 0.4 l-2 -3.8" stroke={ART.kelpBlade} strokeWidth={1.3} strokeLinecap="round" fill="none" />
        <Bead x={-14} y={0.6} r={2.3} fill={tint ?? ART.kelpBulb} />
        <Bead x={0} y={-3.6} r={2.6} fill={tint ?? ART.kelpBulb} />
        <Bead x={14} y={0.6} r={2.3} fill={tint ?? ART.kelpBulb} />
      </g>
    ),
  }),

  def({
    id: 'bow-kelp-ribbon', slot: 'head', name: 'Kelp-Ribbon Bow', bbox: [-16, -16, 32, 22],
    // tint: the ribbon
    render: ({ tint }) => {
      const fill = tint ?? ART.kelpBlade;
      const edge = { stroke: darken(fill, 0.38), strokeWidth: 1.2, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
      return (
        <g>
          <path d="M-2 -5 L-8 5 L-4.4 4.2 L-2.4 5.6 L0.4 -5 M2 -5 L8 5 L4.4 4.2 L2.4 5.6 L-0.4 -5" fill={darken(fill, 0.18)} {...edge} />
          {[1, -1].map((s) => (
            <g key={s} transform={`scale(${s} 1)`}>
              <path d="M0 -6 Q6 -16 13 -14.6 Q16.6 -12 14.6 -5 Q12 1.6 0 -5Z" fill={fill} {...edge} />
              <path d="M2.6 -6.4 Q7.4 -10.6 12 -10.4" stroke={ART.kelpStalk} strokeWidth={1} strokeLinecap="round" fill="none" />
            </g>
          ))}
          <Bead x={0} y={-5.6} r={2.9} fill={darken(fill, 0.18)} />
        </g>
      );
    },
  }),

  // face (see-through only) --------------------------------------------------------------------------
  def({
    id: 'monocle-seaglass', slot: 'face', name: 'Sea-Glass Monocle', bbox: [5, -10, 26, 34], seeThrough: true,
    // tint: the glass
    render: ({ tint }) => (
      <g>
        <circle cx={15} cy={0} r={8.6} fill={tint ?? ART.seaglass} opacity={0.22} />
        <circle cx={15} cy={0} r={8.6} fill="none" stroke={ART.woodShade} strokeWidth={1.8} />
        <path d="M10.4 -5.2 Q12.4 -7 15 -7.2" stroke={ART.glint} strokeWidth={1} strokeLinecap="round" fill="none" opacity={0.8} />
        <path d="M23.2 3 Q29 10 27 22" stroke={ART.woodShade} strokeWidth={0.9} strokeLinecap="round" fill="none" />
      </g>
    ),
  }),
  def({
    id: 'specs-driftwood', slot: 'face', name: 'Driftwood Specs', bbox: [-25, -9, 50, 18], seeThrough: true,
    // tint: the lenses
    render: ({ tint }) => (
      <g>
        <circle cx={-15} cy={0} r={8} fill={tint ?? ART.cream} opacity={0.14} />
        <circle cx={15} cy={0} r={8} fill={tint ?? ART.cream} opacity={0.14} />
        <g fill="none" stroke={ART.wood} strokeWidth={2} strokeLinecap="round">
          <circle cx={-15} cy={0} r={8} />
          <circle cx={15} cy={0} r={8} />
          <path d="M-7 -1.4 Q0 -4.4 7 -1.4" />
          <path d="M-23 -1.6 L-25 -3 M23 -1.6 L25 -3" />
        </g>
      </g>
    ),
  }),

  // neck (at most 14 tall) ---------------------------------------------------------------------------
  def({
    id: 'scarf-kelp-frond', slot: 'neck', name: 'Kelp-Frond Scarf', bbox: [-28, -6, 56, 14],
    // tint: the scarf band and its loose end
    render: ({ tint }) => {
      const fill = tint ?? ART.kelpBlade;
      const edge = darken(fill, 0.38);
      return (
        <g>
          <path d="M-22 1 Q-30 3 -27 7.4 Q-22 8.6 -17 4Z" fill={fill} stroke={edge} strokeWidth={1.2} strokeLinejoin="round" />
          <path d="M-25 -3 Q0 5 25 -3 Q27 0 25 3 Q0 11 -25 3 Q-27 0 -25 -3Z" fill={fill} stroke={edge} strokeWidth={1.2} strokeLinejoin="round" />
          <path d="M-20 0.6 Q0 7.4 20 0.6" stroke={edge} strokeWidth={0.9} fill="none" strokeLinecap="round" opacity={0.7} />
          <path d="M-12 -0.4 l1 4 M-3 1.2 l0.4 4.2 M6 1 l-0.4 4.2 M15 -0.8 l-1 4" stroke={ART.kelpStalk} strokeWidth={0.9} strokeLinecap="round" opacity={0.8} />
          <circle cx={-19.5} cy={2.4} r={2.6} fill={ART.kelpBulb} {...line} strokeWidth={0.9} />
        </g>
      );
    },
  }),
  def({
    id: 'string-buttons', slot: 'neck', name: 'Old Pilings Button String', bbox: [-25, -6, 50, 14],
    // tint: the middle button
    render: ({ tint }) => {
      const buttons: [number, number, number, string][] = [
        [-17, -0.4, 3, ART.coral], [-8.6, 3.2, 3.4, ART.cream], [0, 4.4, 3.6, tint ?? ART.seaglass], [8.6, 3.2, 3.4, ART.lantern], [17, -0.4, 3, ART.woolShade],
      ];
      return (
        <g>
          <path d="M-24 -4 Q0 9.6 24 -4" stroke={ART.ropeShade} strokeWidth={1.3} fill="none" strokeLinecap="round" />
          {buttons.map(([x, y, r, fill]) => (
            <g key={x}>
              <circle cx={x} cy={y} r={r} fill={fill} {...line} strokeWidth={0.9} />
              <circle cx={x - 0.9} cy={y} r={0.55} fill={INK} />
              <circle cx={x + 0.9} cy={y} r={0.55} fill={INK} />
            </g>
          ))}
        </g>
      );
    },
  }),

  def({
    id: 'charm-raft-key', slot: 'neck', name: 'Raft Key Charm', bbox: [-25, -6, 50, 14],
    // tint: the key
    render: ({ tint }) => {
      const fill = tint ?? ART.lantern;
      return (
        <g>
          <path d="M-24 -4.6 Q0 2.6 24 -4.6" stroke={darken(ART.kelpStalk, 0.35)} strokeWidth={2.6} fill="none" strokeLinecap="round" />
          <path d="M-24 -4.6 Q0 2.6 24 -4.6" stroke={ART.kelpBlade} strokeWidth={1.4} fill="none" strokeLinecap="round" />
          <g fill="none" strokeLinecap="round" transform="translate(-3.4 1.4) rotate(24)">
            <path d="M3 0 H11.4 M8 0 V3 M11.2 0 V3.4" stroke={INK} strokeWidth={3.2} />
            <circle r={2.6} stroke={INK} strokeWidth={3.2} />
            <path d="M3 0 H11.4 M8 0 V3 M11.2 0 V3.4" stroke={fill} strokeWidth={1.7} />
            <circle r={2.6} stroke={fill} strokeWidth={1.7} />
          </g>
        </g>
      );
    },
  }),

  // body (open at the front so the bib shows) --------------------------------------------------------
  def({
    id: 'cape-reed-rain', slot: 'body', name: 'Reed Raincape', hides: ['head'], bbox: [-46, -47, 92, 66],
    // tint: the thatch
    render: ({ tint }) => {
      const fill = tint ?? ART.reed;
      const shade = darken(fill, 0.25);
      const panel = 'M-17 -40 Q-34 -44 -43 -30 Q-48 -8 -42 12 l4 5 4 -5 4 5 4 -5 4 5 4 -5 Q-20 -12 -17 -40Z';
      return (
        <g>
          <path d="M-33 -45 Q0 -51 33 -45 Q37 -41 33 -38 Q0 -42 -33 -38 Q-37 -41 -33 -45Z" fill={shade} {...line} />
          {[1, -1].map((s) => (
            <g key={s} transform={`scale(${s} 1)`}>
              <path d={panel} fill={fill} {...line} />
              <path d="M-38 -26 L-37 6 M-32 -32 L-31 8 M-26 -34 L-25 8 M-21 -30 L-20.6 2" stroke={shade} strokeWidth={1} strokeLinecap="round" fill="none" />
              <path d="M-43 -12 Q-31 -8 -20 -13" stroke={shade} strokeWidth={1.2} strokeLinecap="round" fill="none" />
            </g>
          ))}
          <path d="M-17 -40 Q0 -34 17 -40" stroke={ART.ropeShade} strokeWidth={1.4} fill="none" strokeLinecap="round" />
          <Bead x={0} y={-36.6} r={2.2} fill={ART.kelpBulb} />
        </g>
      );
    },
  }),
  def({
    id: 'vest-cork', slot: 'body', name: 'Cork-Float Vest', bbox: [-36, -34, 72, 48],
    // tint: the belt
    render: ({ tint }) => (
      <g>
        <Strap d="M-33 9 Q0 15 33 9" fill={tint ?? ART.coral} w={3.4} />
        {[1, -1].map((s) => (
          <g key={s} transform={`scale(${s} 1)`}>
            <path d="M-34 -30 Q-24 -36 -19 -30 L-18 6 Q-26 11 -34 6Z" fill={ART.cork} {...line} />
            <path d="M-34 -18 Q-26 -15 -18.6 -18 M-34 -6 Q-26 -3 -18.4 -6" stroke={ART.corkShade} strokeWidth={1.1} fill="none" strokeLinecap="round" />
            <circle cx={-29} cy={-24} r={0.8} fill={ART.corkShade} />
            <circle cx={-23} cy={-11} r={0.8} fill={ART.corkShade} />
            <circle cx={-28} cy={0} r={0.8} fill={ART.corkShade} />
          </g>
        ))}
      </g>
    ),
  }),

  // paws (drawn once per paw; radius 13 at most) -----------------------------------------------------
  def({
    id: 'mitts-snowflake', slot: 'paws', name: 'Snowflake Mittens', bbox: [-12.5, -12.5, 25, 25],
    // tint: the mitten wool
    render: ({ tint }) => {
      const fill = tint ?? ART.wool;
      return (
        <g>
          <circle cx={0} cy={0.6} r={11.4} fill={fill} {...line} />
          <path d="M-10.4 -5.4 Q0 -9.4 10.4 -5.4 L10 -9.6 Q0 -13 -10 -9.6Z" fill={ART.coral} {...line} strokeWidth={1} />
          <g stroke={darken(fill, 0.3)} strokeWidth={1.1} strokeLinecap="round" fill="none">
            <path d="M0 -3.4 V7.4 M-4.7 -0.7 L4.7 4.7 M4.7 -0.7 L-4.7 4.7" />
            <path d="M-1.6 -2 L0 -0.6 L1.6 -2 M-1.6 6 L0 4.6 L1.6 6" />
          </g>
        </g>
      );
    },
  }),
  def({
    id: 'cuffs-braid', slot: 'paws', name: 'Braided Kelp Cuffs', bbox: [-11, -13, 22, 9],
    // tint: the braid
    render: ({ tint }) => {
      const fill = tint ?? ART.kelpBlade;
      return (
        <g>
          <path d="M-10 -12.4 Q0 -10 10 -12.4 L10 -6.4 Q0 -4 -10 -6.4Z" fill={fill} stroke={darken(fill, 0.38)} strokeWidth={1.2} strokeLinejoin="round" />
          <path d="M-7 -11 l3 4.4 M-2.6 -10.4 l3 4.6 M2 -10.4 l3 4.4 M-4 -11 l-3 4.4 M0.4 -10.4 l-3 4.6 M5 -11 l-3 4.6" stroke={ART.kelpStalk} strokeWidth={0.9} strokeLinecap="round" />
          <circle cx={7.6} cy={-9} r={1.7} fill={ART.kelpBulb} {...line} strokeWidth={0.8} />
        </g>
      );
    },
  }),

  // back (behind the body: only what pokes past the silhouette shows) --------------------------------
  def({
    id: 'satchel-wrack', slot: 'back', name: 'Wrack Satchel', bbox: [26, -6, 34, 40],
    // tint: the bag
    render: ({ tint }) => {
      const fill = tint ?? ART.leather;
      return (
        <g>
          <path d="M28 2 Q30 -5 40 -4 L52 0 Q58 3 57 12 L55 26 Q52 33 42 31 L30 28Z" fill={fill} {...line} />
          <path d="M39 -4 Q50 4 56.6 13 Q50 16 44 10 Q40 4 39 -4Z" fill={darken(fill, 0.2)} {...line} strokeWidth={1} />
          <circle cx={50.4} cy={12.4} r={1.9} fill={ART.kelpBulb} {...line} strokeWidth={0.8} />
          <Frond len={9} w={2.6} transform="translate(52 28) rotate(64)" />
        </g>
      );
    },
  }),
  def({
    id: 'pack-scallop', slot: 'back', name: 'Scallop Pack', bbox: [-62, -37, 124, 62],
    // tint: the shell
    render: ({ tint }) => (
      <g transform="translate(0 22)">
        <ShellFan r={52} spread={164} ribs={9} fill={tint ?? ART.shellPink} shade={darken(tint ?? ART.shellPink, 0.2)} />
      </g>
    ),
  }),

  // tail (60% along the tail) ------------------------------------------------------------------------
  def({
    id: 'ring-rope', slot: 'tail', name: 'Rope Ring', bbox: [-10, -5, 20, 10],
    // tint: the rope
    render: ({ tint }) => (
      <g>
        <Rope x1={-6.6} y1={0} x2={6.6} y2={0} w={5} fill={tint ?? ART.rope} />
        <circle cx={7.4} cy={2.6} r={1.6} fill={ART.coral} {...line} strokeWidth={0.8} />
      </g>
    ),
  }),
  def({
    id: 'lantern-tail', slot: 'tail', name: 'Tail Lantern', bbox: [-9, -4, 28, 22],
    // tint: the lantern glow
    render: ({ tint }) => (
      <g>
        <path d="M-6.6 0 L6.6 0" stroke={INK} strokeWidth={4.2} strokeLinecap="round" />
        <path d="M-6.6 0 L6.6 0" stroke={ART.kelpStalk} strokeWidth={2.8} strokeLinecap="round" />
        <path d="M6 0.6 Q11 1 11.6 6" stroke={ART.ropeShade} strokeWidth={1.1} fill="none" strokeLinecap="round" />
        <Bulb x={11.6} y={11} r={5} fill={tint ?? ART.lantern} />
      </g>
    ),
  }),

  // held (30 x 30 at most, always upright) -----------------------------------------------------------
  def({
    id: 'pinwheel-shell', slot: 'held', name: 'Shell Pinwheel', bbox: [-12, -15, 24, 30],
    // tint: two of the four blades
    render: ({ tint }) => (
      <g>
        <path d="M0 -4 L0 14" stroke={INK} strokeWidth={3} strokeLinecap="round" />
        <path d="M0 -4 L0 14" stroke={ART.wood} strokeWidth={1.6} strokeLinecap="round" />
        {[0, 90, 180, 270].map((a, i) => (
          <path key={a} transform={`translate(0 -5) rotate(${a})`} d="M0 0 Q1 -8 9 -9 Q8 -2 0 0Z" fill={i % 2 ? ART.cream : (tint ?? ART.shellPink)} {...line} strokeWidth={1} />
        ))}
        <circle cx={0} cy={-5} r={1.7} fill={ART.kelpBulb} {...line} strokeWidth={0.8} />
      </g>
    ),
  }),
  def({
    id: 'lantern-bulb', slot: 'held', name: 'Bulb Lantern', bbox: [-14, -14, 28, 28],
    // tint: the lantern glow
    render: ({ tint }) => (
      <g>
        <path d="M-5 -3 Q0 -15 5 -3" stroke={INK} strokeWidth={2.6} fill="none" strokeLinecap="round" />
        <path d="M-5 -3 Q0 -15 5 -3" stroke={ART.kelpStalk} strokeWidth={1.3} fill="none" strokeLinecap="round" />
        <Bulb x={0} y={3.4} r={8} fill={tint ?? ART.lantern} />
        <path d="M-4.6 -3.4 Q0 -5.6 4.6 -3.4" stroke={ART.kelpStalk} strokeWidth={2} fill="none" strokeLinecap="round" />
      </g>
    ),
  }),
];

export const WEARABLES: Record<WearableId, WearableDef> = Object.fromEntries(LIST.map((w) => [w.id, w]));

export const WEAR_SLOTS: readonly WearSlot[] = ['head', 'face', 'neck', 'body', 'paws', 'back', 'tail', 'held'];
export const isSlot = (v: unknown): v is WearSlot => typeof v === 'string' && (WEAR_SLOTS as readonly string[]).includes(v);

/**
 * What is actually drawn for a `worn` map and a pose: unknown ids are skipped (and left alone in the data),
 * an item sitting in the wrong slot is skipped, and `hides` suppresses other slots while the item is worn.
 */
export function visibleWear(
  worn: Partial<Record<WearSlot, WearableId | null | undefined>>,
  poseHidden: readonly WearSlot[] = [],
): Partial<Record<WearSlot, WearableDef>> {
  const out: Partial<Record<WearSlot, WearableDef>> = {};
  const hidden = new Set<WearSlot>(poseHidden);
  for (const slot of WEAR_SLOTS) {
    const id = worn[slot];
    const item = id ? WEARABLES[id] : undefined;
    if (item && item.slot === slot) out[slot] = item;
  }
  for (const slot of WEAR_SLOTS) {
    const item = out[slot];
    if (item && !hidden.has(slot)) for (const h of item.hides ?? []) hidden.add(h);
  }
  for (const slot of hidden) if (slot !== 'face') delete out[slot];
  return out;
}
