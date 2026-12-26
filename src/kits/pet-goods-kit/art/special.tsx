// The three special renderers (spec 4.9): postcards, parcels and blankets.
import type { ReactNode } from 'react';
import { POSTCARD_SCENES } from '../catalog/postcards';
import type { PostcardScene } from '../catalog/postcards';
import { isHex, mix, normHex } from '../logic/color';
import { makeRng } from '../logic/random';
import type { ItemMeta, Palette, PaletteId, PaletteSlot, PatternId } from '../types';
import { PALETTES, PALETTE_IDS } from './palettes';
import { PatternDef } from './patterns';
import { drawPrimitive } from './primitives';

const INK = '#3A3F55';
const PAPER = '#FFFBF2';

/** Place a primitive: the outline stays 2.5 view-box units (or `line`) whatever the scale. */
export function put(
  p: Parameters<typeof drawPrimitive>[0], v: number, at: { x: number; y: number; s: number; r?: number; flip?: boolean },
  brush: { f: string; a?: string; g: string; d: string; e: string }, key: string, line = 2.5,
): ReactNode {
  return (
    <g key={key} transform={`translate(${at.x} ${at.y}) rotate(${at.r ?? 0}) scale(${at.flip ? -at.s : at.s} ${at.s})`}>
      {drawPrimitive(p, v, { f: brush.f, a: brush.a ?? brush.f, g: brush.g, d: brush.d, e: brush.e, sw: line / at.s })}
    </g>
  );
}

// ── Postcards ──────────────────────────────────────────────────────────────────────────────────────────────
export type PostcardView = 'day' | 'dusk' | 'night';
export interface PostcardColors { sky: string; water: string; accent: string }

/** The colours of a view, with any override a feature put in `meta`. */
export function postcardColors(scene: PostcardColors, view: PostcardView, meta?: ItemMeta): PostcardColors {
  const take = (key: keyof PostcardColors): string => (isHex(meta?.[key]) ? normHex(meta[key] as string) : scene[key]);
  const base = { sky: take('sky'), water: take('water'), accent: take('accent') };
  if (view === 'dusk') return { ...base, sky: mix(base.sky, '#F2A65A', 0.5) };
  if (view === 'night') return { ...base, sky: mix(base.sky, '#141C33', 0.7), water: mix(base.water, '#141C33', 0.4) };
  return base;
}

function Motif({ scene, c, view }: { scene: PostcardScene; c: PostcardColors; view: PostcardView }): ReactNode {
  const dark = mix(c.water, '#141C33', 0.62);
  const leaf = mix(c.water, '#DDEBC8', 0.32);
  const pale = mix(c.accent, '#FFFBF2', 0.55);
  const accent = { f: c.accent, g: pale, d: dark, e: PAPER };
  const green = { f: leaf, g: mix(c.water, dark, 0.4), d: dark, e: mix(leaf, '#FFFFFF', 0.45) };
  const sand = { f: mix(c.accent, '#F3E4C2', 0.6), g: c.accent, d: dark, e: PAPER };
  const L = 1.5;
  const dots = (pts: readonly (readonly [number, number, number])[], fill: string): ReactNode => pts.map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={fill} />);
  switch (scene.motif) {
    case 'fronds':
      return (
        <>
          <path d="M20 26L30 80M46 26L48 80M70 26L64 80" stroke={mix(c.accent, c.sky, 0.45)} strokeWidth={5} opacity={0.5} strokeLinecap="round" />
          {put('plant', 0, { x: 26, y: 58, s: 0.8 }, green, 'a', L)}
          {put('plant', 0, { x: 50, y: 52, s: 0.98, flip: true }, green, 'b', L)}
          {put('plant', 0, { x: 73, y: 61, s: 0.7 }, green, 'c', L)}
          {put('bulb', 0, { x: 39, y: 68, s: 0.24 }, accent, 'd', L)}
          {put('bulb', 0, { x: 62, y: 64, s: 0.22 }, accent, 'e', L)}
        </>
      );
    case 'urchins':
      return (
        <>
          <path d="M10 70Q30 60 52 66T90 64V83H10Z" fill={mix(c.water, '#D9D0EC', 0.4)} stroke={dark} strokeWidth={L} strokeLinejoin="round" />
          {put('shell', 5, { x: 28, y: 63, s: 0.42 }, accent, 'a', L)}
          {put('shell', 5, { x: 71, y: 69, s: 0.34 }, { ...accent, f: pale, g: c.accent }, 'b', L)}
          {put('plant', 0, { x: 50, y: 56, s: 0.44 }, { ...green, f: '#86A873', g: '#4F7F5B' }, 'c', L)}
        </>
      );
    case 'eelgrass':
      return (
        <>
          {put('plant', 1, { x: 22, y: 60, s: 0.72 }, green, 'a', L)}
          {put('plant', 1, { x: 78, y: 57, s: 0.86, flip: true }, green, 'b', L)}
          {put('plant', 1, { x: 40, y: 67, s: 0.5 }, green, 'c', L)}
          {put('feather', 0, { x: 55, y: 72, s: 0.4, r: 78 }, { ...accent, f: pale }, 'd', L)}
        </>
      );
    case 'clams':
      return (
        <>
          <path d="M10 68Q32 60 54 67T90 66V83H10Z" fill={sand.f} stroke={dark} strokeWidth={L} strokeLinejoin="round" />
          {put('shell', 3, { x: 30, y: 67, s: 0.44, r: -8 }, accent, 'a', L)}
          {put('shell', 3, { x: 66, y: 70, s: 0.36, r: 12 }, { ...accent, f: PAPER, g: c.accent }, 'b', L)}
          {put('shell', 0, { x: 50, y: 74, s: 0.24 }, accent, 'c', L)}
        </>
      );
    case 'cairn':
      return (
        <>
          {put('stone', 0, { x: 24, y: 72, s: 0.6 }, { f: mix(c.water, '#AEB6B8', 0.4), g: c.water, d: dark, e: c.sky }, 'r', L)}
          {put('stone', 5, { x: 54, y: 57, s: 0.82 }, { f: '#AEB6B8', g: '#7B8589', d: dark, e: PAPER }, 'a', L)}
          <path d="M12 77Q20 70 27 77T42 77T57 77T72 77T89 77" fill="none" stroke={c.accent} strokeWidth={2.4} strokeLinecap="round" />
          {dots([[76, 52, 2], [82, 60, 1.6], [30, 52, 1.8], [36, 45, 1.3], [80, 44, 1.2], [73, 63, 1.4]], c.accent)}
        </>
      );
    case 'pilings':
      return (
        <>
          {put('plank', 2, { x: 26, y: 57, s: 0.72 }, { f: '#8D6B50', g: '#C4A27F', d: dark, e: PAPER }, 'a', L)}
          {put('plank', 2, { x: 48, y: 61, s: 0.66, r: 4 }, { f: '#8D6B50', g: '#C4A27F', d: dark, e: PAPER }, 'b', L)}
          {put('plank', 2, { x: 70, y: 56, s: 0.76, r: -3 }, { f: '#8D6B50', g: '#C4A27F', d: dark, e: PAPER }, 'c', L)}
          <path d="M10 73Q17 69 24 73T38 73T52 73T66 73T80 73T90 73V83H10Z" fill={c.water} />
          <path d="M12 74Q18 70 24 74T38 74T52 74T66 74T80 74T89 74" fill="none" stroke={mix(c.water, '#FFFFFF', 0.5)} strokeWidth={1.6} strokeLinecap="round" />
          {put('button', 1, { x: 59, y: 77, s: 0.24 }, accent, 'd', L)}
        </>
      );
    case 'edge':
      return (
        <>
          <path d="M44 50Q52 47 60 50T76 50T89 50M52 58Q59 55 66 58T80 58T89 58" fill="none" stroke={mix(c.water, '#FFFFFF', 0.5)} strokeWidth={1.6} strokeLinecap="round" />
          {/* home, still in sight: the raft and its lantern */}
          <path d="M67 53V40H74" fill="none" stroke={dark} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={74} cy={45} r={3.6} fill={c.accent} stroke={dark} strokeWidth={1.4} />
          <rect x={58} y={52.4} width={22} height={5} rx={2.4} fill="#B58A62" stroke={dark} strokeWidth={1.6} />
          {put('plant', 0, { x: 20, y: 52, s: 0.98 }, green, 'a', L)}
          {put('plant', 0, { x: 35, y: 61, s: 0.74, flip: true }, green, 'b', L)}
          {put('plant', 0, { x: 50, y: 71, s: 0.42 }, green, 'c', L)}
          {put('bulb', 0, { x: 27, y: 72, s: 0.22 }, accent, 'd', L)}
          <path d="M12 79Q19 75 26 79T40 79T54 79T68 79T88 79" fill="none" stroke={PAPER} strokeWidth={2} strokeLinecap="round" />
        </>
      );
    case 'arch':
      return (
        <>
          {put('plank', 4, { x: 50, y: 56, s: 1.02 }, { f: mix(c.water, '#7B8589', 0.45), g: c.water, d: dark, e: mix(c.water, '#FFFFFF', 0.4) }, 'a', L)}
          <path d="M37 78Q44 74 50 78T64 78" fill="none" stroke={c.accent} strokeWidth={1.8} strokeLinecap="round" />
          {dots([[43, 57, 1.5], [55, 50, 1.9], [50, 66, 1.4], [59, 63, 1.2], [46, 46, 1]], c.accent)}
        </>
      );
    default:
      return (
        <>
          <path d="M13 66Q22 61 31 66T49 66T67 66T87 66M20 75Q29 70 38 75T56 75T80 75" fill="none" stroke={mix(c.water, c.accent, 0.55)} strokeWidth={2} strokeLinecap="round" />
          {put('glass', 3, { x: 34, y: 70, s: 0.2 }, { ...accent, g: PAPER }, 'a', 1.2)}
          {put('glass', 3, { x: 61, y: 63, s: 0.26 }, { ...accent, g: PAPER }, 'b', 1.2)}
          {put('glass', 3, { x: 76, y: 75, s: 0.17 }, { ...accent, g: PAPER }, 'c', 1.2)}
          {dots([[24, 60, 1.4], [47, 76, 1.6], [53, 57, 1.2], [70, 70, 1.3], [84, 60, 1.2], [18, 71, 1.1], [42, 62, 1]], view === 'day' ? mix(c.accent, '#FFFFFF', 0.4) : c.accent)}
        </>
      );
  }
}

export function PostcardArt({ itemId, view, meta, uid }: { itemId: string; view: PostcardView; meta?: ItemMeta; uid: string }): ReactNode {
  const scene = POSTCARD_SCENES[itemId];
  if (!scene) return null;
  const c = postcardColors(scene, view, meta);
  const clip = `${uid}-c`;
  const sunY = view === 'day' ? 32 : view === 'dusk' ? 45 : 31;
  return (
    <g>
      <rect x={3} y={12} width={94} height={76} rx={6} fill={PAPER} stroke={INK} strokeWidth={2.5} />
      <clipPath id={clip}><rect x={9} y={18} width={82} height={64} rx={3} /></clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect x={9} y={18} width={82} height={64} fill={c.sky} />
        {view === 'night'
          ? (
            <>
              {([[18, 25], [31, 37], [44, 24], [16, 42], [57, 34], [68, 46]] as const).map(([x, y], i) => <circle key={x} cx={x} cy={y} r={i % 2 ? 1 : 1.5} fill={PAPER} />)}
              <circle cx={32} cy={sunY} r={6.6} fill="#F1EDDD" /><circle cx={35.4} cy={sunY - 2.2} r={5.6} fill={c.sky} />
            </>
          )
          : <circle cx={30} cy={sunY} r={7.4} fill={view === 'dusk' ? '#F9D27A' : mix(c.accent, '#FFF1C2', 0.6)} />}
        <path d="M9 53Q19 49.6 29 53T49 53T69 53T91 53V84H9Z" fill={c.water} />
        <Motif scene={scene} c={c} view={view} />
      </g>
      <rect x={9} y={18} width={82} height={64} rx={3} fill="none" stroke={INK} strokeWidth={1.2} opacity={0.55} />
      <rect x={75} y={21} width={12.5} height={14.5} rx={1} fill={PAPER} stroke={INK} strokeWidth={1.2} strokeDasharray="1.6 1.2" />
      <circle cx={81.2} cy={28.2} r={3.4} fill={c.accent} stroke={INK} strokeWidth={0.8} />
    </g>
  );
}

// ── Parcels ────────────────────────────────────────────────────────────────────────────────────────────────
interface WrapLook { pal: PaletteId; pat: PatternId; tie: 'frond' | 'twine' | 'net' | 'shell' | 'cork' | 'knot'; shape: 'soft' | 'box' }
export const WRAP_LOOKS: Readonly<Record<string, WrapLook>> = {
  'wrap-kelp-ribbon': { pal: 'seaglass', pat: 'none', tie: 'frond', shape: 'box' },
  'wrap-sailcloth-twine': { pal: 'sand', pat: 'stripe', tie: 'twine', shape: 'soft' },
  'wrap-net-bundle': { pal: 'storm', pat: 'none', tie: 'net', shape: 'soft' },
  'wrap-shell-lid-box': { pal: 'shellpink', pat: 'dots', tie: 'shell', shape: 'box' },
  'wrap-lantern-paper': { pal: 'lantern', pat: 'wave', tie: 'knot', shape: 'soft' },
  'wrap-driftwood-box': { pal: 'driftwood', pat: 'none', tie: 'cork', shape: 'box' },
};

export function ParcelArt({ wrapId, uid, open = false }: { wrapId: string; uid: string; open?: boolean }): ReactNode {
  const look = WRAP_LOOKS[wrapId] ?? WRAP_LOOKS['wrap-kelp-ribbon'];
  if (!look) return null;
  const p = PALETTES[look.pal];
  const id = `${uid}-w`;
  const fill = look.pat === 'none' ? p.a : `url(#${id})`;
  const kelp = PALETTES.kelp;
  const tieCol = look.tie === 'frond' ? { a: kelp.a, d: kelp.d } : { a: p.c, d: p.d };
  const stroke = { stroke: p.d, strokeWidth: 2.5, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  return (
    <g>
      {look.pat !== 'none' && <defs><PatternDef id={id} pat={look.pat} bg={p.a} fg={p.b} /></defs>}
      {look.shape === 'box'
        ? (
          <>
            <path d="M17 44H83V82Q83 88 77 88H23Q17 88 17 82Z" fill={fill} {...stroke} />
            {wrapId === 'wrap-driftwood-box' && <path d="M17 58H83M17 72H83M26 51H40M58 65H74M28 80H48" fill="none" stroke={p.d} strokeWidth={1.6} strokeLinecap="round" opacity={0.7} />}
            <path d="M23 80V52" fill="none" stroke={p.e} strokeWidth={2.5} strokeLinecap="round" opacity={0.8} />
          </>
        )
        : <path d="M22 46Q14 60 18 78Q20 89 50 89Q80 89 82 78Q86 60 78 46Q64 39 50 39Q36 39 22 46Z" fill={fill} {...stroke} />}
      {!open && (
        <>
          {look.tie === 'net'
            ? put('rope', 4, { x: 50, y: 64, s: 1.02 }, { f: p.b, g: p.a, d: p.d, e: p.e }, 'net', 1.5)
            : (
              <g className="gk-tie" fill="none" strokeLinecap="butt">
                <path pathLength={1} d="M50 42V87" stroke={tieCol.d} strokeWidth={8.6} /><path pathLength={1} d="M50 42V86.6" stroke={tieCol.a} strokeWidth={4.8} />
                {look.shape === 'soft' && <><path pathLength={1} d="M18 66Q50 74 82 66" stroke={tieCol.d} strokeWidth={8.6} /><path pathLength={1} d="M19 66Q50 74 81 66" stroke={tieCol.a} strokeWidth={4.8} /></>}
              </g>
            )}
          {look.shape === 'box'
            ? (
              <>
                <rect x={12} y={32} width={76} height={15} rx={4} fill={look.pat === 'none' ? p.b : p.b} {...stroke} />
                <path d="M18 36.6H36" fill="none" stroke={p.e} strokeWidth={2.4} strokeLinecap="round" />
                <path d="M50 32V47" stroke={tieCol.d} strokeWidth={8.6} /><path d="M50 33V46" stroke={tieCol.a} strokeWidth={4.8} />
              </>
            )
            : <path d="M40 40Q32 24 26 20Q42 26 50 24Q58 26 74 20Q68 24 60 40Q50 45 40 40Z" fill={fill} {...stroke} />}
          {look.tie === 'frond' && (
            <>
              {put('plant', 0, { x: 33, y: 22, s: 0.56, r: -56 }, { f: kelp.b, g: kelp.a, d: kelp.d, e: kelp.e }, 'f1', 2.2)}
              {put('plant', 0, { x: 67, y: 22, s: 0.56, r: 56, flip: true }, { f: kelp.b, g: kelp.a, d: kelp.d, e: kelp.e }, 'f2', 2.2)}
              {put('button', 4, { x: 50, y: 31, s: 0.26 }, { f: kelp.c, g: kelp.b, d: kelp.d, e: kelp.e }, 'k', 2.2)}
            </>
          )}
          {look.tie === 'shell' && put('shell', 0, { x: 50, y: 25, s: 0.72 }, { f: p.a, g: p.c, d: p.d, e: p.e }, 'lid')}
          {look.tie === 'cork' && put('button', 3, { x: 50, y: 30, s: 0.6 }, { f: p.c, g: p.b, d: p.d, e: p.e }, 'cork')}
          {(look.tie === 'twine' || look.tie === 'knot' || look.tie === 'net') && put('rope', 3, { x: 50, y: 41, s: 0.62 }, { f: p.c, a: p.c, g: p.b, d: p.d, e: p.e }, 'knot', 2)}
        </>
      )}
      {open && <path d={look.shape === 'box' ? 'M17 44L6 30M83 44L94 30M19 46H81' : 'M22 46Q8 40 10 28M78 46Q92 40 90 28M24 47Q50 56 76 47'} fill="none" {...stroke} />}
    </g>
  );
}

// ── Blankets ───────────────────────────────────────────────────────────────────────────────────────────────
export interface BlanketRow { slot: Extract<PaletteSlot, 'a' | 'b' | 'c' | 'e'>; pat: Extract<PatternId, 'none' | 'stripe' | 'dots' | 'wave'> }
export interface BlanketWeave { pal: PaletteId; rows: BlanketRow[] }

const ROW_SLOTS = ['a', 'b', 'c', 'e'] as const;
const ROW_PATS = ['none', 'stripe', 'dots', 'wave'] as const;
export const MAX_BLANKET_ROWS = 12;

/** The weave of a loom blanket, the same on every phone. More than twelve rows are sampled evenly down to twelve. */
export function loomWeave(meta?: ItemMeta): BlanketWeave {
  const r = makeRng(String(meta?.seed ?? 'loom'));
  const pal = r.pick(PALETTE_IDS);
  const asked = Number(meta?.rows ?? 8);
  const count = Math.min(24, Math.max(4, Number.isFinite(asked) ? Math.round(asked) : 8));
  const rows: BlanketRow[] = [];
  for (let i = 0; i < count; i++) rows.push({ slot: r.pick(ROW_SLOTS), pat: r.pick(ROW_PATS) });
  if (count <= MAX_BLANKET_ROWS) return { pal, rows };
  return { pal, rows: Array.from({ length: MAX_BLANKET_ROWS }, (_, i) => rows[Math.floor((i * count) / MAX_BLANKET_ROWS)] as BlanketRow) };
}

const row = (slot: BlanketRow['slot'], pat: BlanketRow['pat'] = 'none'): BlanketRow => ({ slot, pat });
const FIXED_BLANKETS: Readonly<Record<string, BlanketWeave>> = {
  'blanket-kelp-weave': { pal: 'kelp', rows: [row('a'), row('b', 'stripe'), row('a'), row('c'), row('a'), row('b', 'wave'), row('a')] },
  'blanket-fog-grey-throw': { pal: 'slate', rows: [row('b'), row('b'), row('e'), row('b'), row('b'), row('e'), row('b')] },
  'blanket-star-patch': { pal: 'midnight', rows: [row('a'), row('b'), row('b'), row('b'), row('a')] },
};
export const blanketWeave = (itemId: string, meta?: ItemMeta): BlanketWeave => FIXED_BLANKETS[itemId] ?? loomWeave(meta);

/** Five-point stars on the star-patch blanket: [x, y, radius]. */
const STARS: readonly [number, number, number][] = [[27, 47, 6], [50, 56, 8], [72, 44, 6.5], [70, 64, 3.6], [36, 66, 3.6], [50, 40, 3.2]];
const star = ([cx, cy, r]: readonly [number, number, number]): string => `M${Array.from({ length: 10 }, (_, i) => {
  const a = (i * Math.PI) / 5 - Math.PI / 2;
  const k = i % 2 ? r * 0.46 : r;
  return `${Math.round((cx + Math.cos(a) * k) * 10) / 10} ${Math.round((cy + Math.sin(a) * k) * 10) / 10}`;
}).join('L')}Z`;

const PATCHES: readonly [PaletteId, PaletteSlot, PatternId][] = [
  ['coral', 'a', 'none'], ['foam', 'a', 'dots'], ['lantern', 'a', 'none'], ['kelp', 'b', 'check'], ['shellpink', 'a', 'wave'], ['storm', 'b', 'none'],
  ['sunwarm', 'a', 'stripe'], ['seaglass', 'a', 'none'], ['pearl', 'a', 'dots'], ['ember', 'b', 'none'], ['moss', 'b', 'none'], ['sand', 'a', 'check'],
];

export function BlanketArt({ itemId, meta, uid }: { itemId: string; meta?: ItemMeta; uid: string }): ReactNode {
  const patch = itemId === 'blanket-patch-and-patch';
  const weave = blanketWeave(itemId, meta);
  const p: Palette = patch ? PALETTES.driftwood : PALETTES[weave.pal];
  const top = 20;
  const height = 60;
  const h = height / weave.rows.length;
  const clip = `${uid}-b`;
  return (
    <g>
      {[18, 27, 36, 45, 55, 64, 73, 82].map((x) => <path key={x} d={`M${x} 78V89`} stroke={p.d} strokeWidth={2.8} strokeLinecap="round" />)}
      <rect x={16} y={11} width={74} height={62} rx={8} fill={patch ? p.b : mix(p.a, p.d, 0.28)} stroke={p.d} strokeWidth={2.5} />
      <clipPath id={clip}><rect x={10} y={top} width={80} height={height} rx={7} /></clipPath>
      <g clipPath={`url(#${clip})`}>
        {patch
          ? PATCHES.map(([pal, slot, pat], i) => {
            const id = `${uid}-p${i}`;
            const q = PALETTES[pal];
            const x = 10 + (i % 4) * 20;
            const y = top + Math.floor(i / 4) * 20;
            return (
              <g key={id}>
                {pat !== 'none' && <defs><PatternDef id={id} pat={pat} bg={q[slot]} fg={q.e} /></defs>}
                <rect x={x} y={y} width={20} height={20} fill={pat === 'none' ? q[slot] : `url(#${id})`} />
                <rect x={x} y={y} width={20} height={20} fill="none" stroke={p.d} strokeWidth={1.4} strokeDasharray="2.4 2.2" />
              </g>
            );
          })
          : weave.rows.map((rw, i) => {
            const id = `${uid}-r${i}`;
            const bg = p[rw.slot];
            const fg = rw.slot === 'e' ? p.b : rw.slot === 'b' ? p.a : p.b;
            return (
              <g key={id}>
                {rw.pat !== 'none' && <defs><PatternDef id={id} pat={rw.pat} bg={bg} fg={fg} /></defs>}
                <rect x={10} y={top + i * h} width={80} height={h + 0.3} fill={rw.pat === 'none' ? bg : `url(#${id})`} />
                {i > 0 && <path d={`M10 ${top + i * h}H90`} stroke={p.d} strokeWidth={0.9} opacity={0.4} strokeDasharray="3 2" />}
              </g>
            );
          })}
        {itemId === 'blanket-star-patch' && STARS.map((s) => <path key={s[0] + s[1]} d={star(s)} fill={p.c} stroke={p.d} strokeWidth={1.4} strokeLinejoin="round" />)}
        <path d="M78 20Q71 50 79 80H90V20Z" fill={p.d} opacity={0.12} />
      </g>
      <rect x={10} y={top} width={80} height={height} rx={7} fill="none" stroke={p.d} strokeWidth={2.5} />
      <path d="M17 27H34" stroke={p.e} strokeWidth={2.5} strokeLinecap="round" opacity={0.85} />
    </g>
  );
}

/** Up to five small chips on a keepstone; the positions belong to that one stone. */
export function wearMarks(ownedId: string, wear: unknown): { x: number; y: number; r: number }[] {
  const count = Math.min(5, Math.max(0, Math.floor(Number(wear) || 0)));
  const r = makeRng(ownedId);
  return Array.from({ length: count }, () => {
    const t = r.next() * Math.PI * 2;
    const k = 0.35 + r.next() * 0.45;
    return { x: Math.round((50 + Math.cos(t) * 36 * k) * 10) / 10, y: Math.round((50 + Math.sin(t) * 24 * k) * 10) / 10, r: Math.round((1.5 + r.next() * 1.2) * 10) / 10 };
  });
}
