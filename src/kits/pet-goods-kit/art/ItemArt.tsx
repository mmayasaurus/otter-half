// ItemArt: one picture for every catalog id (spec 4.9). Decor, keepsakes and keepstones come from recipes,
// wearables from the otter kit, and postcards, wraps and blankets from their own renderers.
import { memo, useId } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { WEARABLES } from '@/kits/pet-otter-kit';
import { getItem, itemName } from '../catalog';
import type { ArtLayer, ArtRecipe, ItemArtProps, Palette } from '../types';
import { cellViewBox } from './bounds';
import './goods.css';
import { PALETTES, isPaletteId } from './palettes';
import { PatternDef } from './patterns';
import { drawPrimitive } from './primitives';
import { RECIPES, UNKNOWN_RECIPE } from './recipes';
import { BlanketArt, ParcelArt, PostcardArt, wearMarks } from './special';

const needsPattern = (l: ArtLayer): boolean => l.pat !== undefined && l.pat !== 'none';

function Layers({ recipe, pal, uid }: { recipe: ArtRecipe; pal: Palette; uid: string }): ReactNode {
  return (
    <>
      {recipe.layers.some(needsPattern) && (
        <defs>
          {recipe.layers.map((l, i) => (needsPattern(l)
            ? <PatternDef key={i} id={`${uid}-${i}`} pat={l.pat ?? 'none'} bg={pal[l.c ?? 'a']} fg={pal[l.c2 ?? 'b']} />
            : null))}
        </defs>
      )}
      {recipe.layers.map((l, i) => {
        const s = l.s ?? 1;
        const a = pal[l.c ?? 'a'];
        return (
          <g key={i} transform={`translate(${l.x} ${l.y}) rotate(${l.r ?? 0}) scale(${l.flip ? -s : s} ${s})`}>
            {drawPrimitive(l.p, l.v ?? 0, { f: needsPattern(l) ? `url(#${uid}-${i})` : a, a, g: pal[l.c2 ?? 'b'], d: pal.d, e: pal.e, sw: 2.5 / s })}
          </g>
        );
      })}
    </>
  );
}

function Wearable({ id, tint }: { id: string; tint?: string }): ReactNode {
  const def = WEARABLES[id];
  if (!def) return null;
  const [x, y, w, h] = def.bbox;
  const ctx = tint ? { pose: 'float' as const, stage: 'raftmate' as const, tint } : { pose: 'float' as const, stage: 'raftmate' as const };
  const pair = def.slot === 'paws';
  const boxW = pair ? w * 2.1 : w;
  const s = Math.min(92 / boxW, 92 / h, 3.2);
  const at = (cx: number, flip = false): string => `translate(${cx} 50) scale(${flip ? -s : s} ${s}) translate(${-(x + w / 2)} ${-(y + h / 2)})`;
  if (!pair) return <g transform={at(50)}>{def.render(ctx)}</g>;
  const off = (w * s * 1.08) / 2;
  return <><g transform={at(50 - off)}>{def.render(ctx)}</g><g transform={at(50 + off, true)}>{def.render(ctx)}</g></>;
}

/** Soft halo behind lamps: the one two-stop glow the style allows. */
function Halo({ uid, colour }: { uid: string; colour: string }): ReactNode {
  return (
    <>
      <defs><radialGradient id={`${uid}-g`}><stop offset="0" stopColor={colour} stopOpacity={0.7} /><stop offset="1" stopColor={colour} stopOpacity={0} /></radialGradient></defs>
      <circle cx={50} cy={52} r={49} fill={`url(#${uid}-g)`} />
    </>
  );
}

const SPARK = 'M0 -5Q0.8 -0.8 5 0Q0.8 0.8 0 5Q-0.8 0.8 -5 0Q-0.8 -0.8 0 -5Z';

function ItemArtImpl({ itemId, variant, size = 64, meta, animate = false, decorative = false, fit = 'square', wearSeed, className }: ItemArtProps): ReactNode {
  const uid = `gk${useId().replace(/[^A-Za-z0-9]/g, '')}`;
  const reduced = useReducedMotion();
  const def = getItem(itemId);
  const moving = animate && !reduced;
  const recipe = (def && RECIPES[itemId]) ?? UNKNOWN_RECIPE;
  const tint = def?.variants?.find((v) => v.id === variant)?.tint;
  const pal = PALETTES[isPaletteId(tint) ? tint : recipe.pal];

  let body: ReactNode;
  let anim: ArtRecipe['anim'];
  if (def?.kind === 'wearable') body = <Wearable id={def.wearable?.wearableId ?? itemId} {...(isPaletteId(tint) ? { tint: PALETTES[tint].a } : {})} />;
  else if (def?.kind === 'postcard') body = <PostcardArt itemId={itemId} view={variant === 'dusk' || variant === 'night' ? variant : 'day'} uid={uid} {...(meta ? { meta } : {})} />;
  else if (def?.kind === 'wrap') body = <ParcelArt wrapId={itemId} uid={uid} />;
  else if (def?.kind === 'blanket') body = <BlanketArt itemId={itemId} uid={uid} {...(meta ? { meta } : {})} />;
  else {
    anim = recipe.anim;
    body = (
      <>
        <Layers recipe={recipe} pal={pal} uid={uid} />
        {def?.kind === 'keepstone' && wearMarks(wearSeed ?? itemId, meta?.wear).map((m, i) => (
          <path key={i} d={`M${m.x - m.r * 1.6} ${m.y}l${m.r * 1.5} ${-m.r}l${m.r * 1.6} ${m.r * 0.9}l${-m.r * 1.4} ${m.r * 0.9}Z`} fill={pal.d} opacity={0.75} />
        ))}
      </>
    );
  }

  const cells = fit === 'cells' && def?.decor && RECIPES[itemId] ? cellViewBox(recipe.layers, def.decor.w, def.decor.h, def.decor.zone) : null;
  const box = cells ?? { x: 0, y: 0, w: 100, h: 100 };
  const pivot: CSSProperties = { transformOrigin: `50px ${def?.decor?.zone === 'hang' ? box.y + 4 : box.y + box.h - 6}px` };
  const motionClass = moving && anim && anim !== 'twinkle' ? `gk-${anim}` : undefined;

  return (
    <svg
      viewBox={`${r2(box.x)} ${r2(box.y)} ${r2(box.w)} ${r2(box.h)}`}
      width={size}
      height={r2((size * box.h) / box.w)}
      className={className ? `block shrink-0 ${className}` : 'block shrink-0'}
      overflow="visible"
      focusable="false"
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': itemName(itemId, variant, meta) })}
    >
      {anim === 'glow' && <g className={moving ? 'gk-glow' : undefined}><Halo uid={uid} colour={pal.b} /></g>}
      {motionClass && motionClass !== 'gk-glow' ? <g className={motionClass} style={pivot}>{body}</g> : body}
      {anim === 'twinkle' && (
        <g className={moving ? 'gk-twinkle' : undefined} fill={pal.e} stroke={pal.d} strokeWidth={0.8} strokeLinejoin="round">
          <path d={SPARK} transform="translate(30 24) scale(1.2)" /><path d={SPARK} transform="translate(72 31) scale(.95)" /><path d={SPARK} transform="translate(62 68) scale(1.05)" />
        </g>
      )}
    </svg>
  );
}

const r2 = (v: number): number => Math.round(v * 100) / 100;

export const ItemArt = memo(ItemArtImpl);
ItemArt.displayName = 'ItemArt';
