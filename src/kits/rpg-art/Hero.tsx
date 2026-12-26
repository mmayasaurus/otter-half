import { useMemo } from 'react';
import type { JSX } from 'react';
import { useReducedMotion } from '@/core/fx';
import type { HeroLook, Id, MarkId, MemberId } from '@/kits/rpg-engine';
import { autoTrimmed, normalizeLook, stableStringify } from './look';
import { heroThumbUrl } from './raster';
import { a11y, inside, px, rootProps, useUid } from './render';
import { composeHero, composePortrait } from './rig/compose';
import { composePair, PAIR_WIDTH, TENSION } from './rig/pair';
import type { Expression, Facing, PairScene, Pose } from './types';
import './rpg-art.css';

export interface HeroFigureProps {
  look: HeroLook;
  /** Up to 3 gear art ids (tool, garb, charm); mementos and unknown ids are ignored. */
  gearArt?: Id[];
  /** Default 'idle'. */
  pose?: Pose;
  /** Default: the pose's own expression. */
  expression?: Expression;
  /** CSS px, square. Default 96. */
  size?: number;
  /** Default 'right'. */
  facing?: Facing;
  /** Three motes over the head and a tinted ring on the ground. */
  aura?: MarkId | 'tether';
  /** Given: `role="img"` with this name. Left out: hidden from assistive technology. */
  title?: string;
  /** Default true. Never animates under 40 px or with reduced motion. */
  animate?: boolean;
  /** Ground shadow, default true. */
  shadow?: boolean;
  className?: string;
}

/** Below this nothing moves: it would only shimmer. */
const STILL_UNDER = 40;

export function HeroFigure(p: HeroFigureProps): JSX.Element {
  const { look, pose = 'idle', expression, facing = 'right', aura, shadow = true } = p;
  const gearArt = p.gearArt ?? [];
  const uid = useUid();
  const reduced = useReducedMotion();
  const size = px(p.size, 96);
  const animate = p.animate !== false && !reduced && size >= STILL_UNDER;
  const lookKey = stableStringify(normalizeLook(look));
  const gearKey = gearArt.join(',');
  const tree = useMemo(
    () => composeHero({ look, gearArt, pose, facing, uid, animate, shadow, ...(expression ? { expression } : {}), ...(aura ? { aura } : {}) }),
    // The two keys stand for `look` and `gearArt`, which callers often rebuild on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lookKey, gearKey, pose, expression, facing, aura, uid, animate, shadow],
  );
  const { className, ...root } = rootProps(tree);
  return (
    <svg {...root} {...a11y(p.title)} width={size} height={size} className={[className, p.className].filter(Boolean).join(' ') || undefined}>
      {p.title && <title>{p.title}</title>}
      {inside(tree)}
    </svg>
  );
}

export interface HeroPortraitProps {
  look: HeroLook;
  /** Default 44. */
  size?: number;
  /** CSS colour of the ring. */
  ring?: string;
  expression?: Expression;
  /** Hats, collars and neck charms show; everything else is left out. */
  gearArt?: Id[];
  title?: string;
}

export function HeroPortrait(p: HeroPortraitProps): JSX.Element {
  const uid = useUid();
  const size = px(p.size, 44);
  const tree = composePortrait({
    look: p.look, uid, disc: 'var(--oh-surface-2)', ...(p.gearArt ? { gearArt: p.gearArt } : {}),
    ...(p.ring ? { ring: p.ring } : {}), ...(p.expression ? { expression: p.expression } : {}),
  });
  return (
    <svg {...rootProps(tree)} {...a11y(p.title)} width={size} height={size}>
      {p.title && <title>{p.title}</title>}
      {inside(tree)}
    </svg>
  );
}

export interface HeroPairProps {
  /** Seat `a` of the campaign: always on the left. See `pairOrder`. */
  a: HeroLook; b: HeroLook;
  scene: PairScene;
  /** Height in px, default 120. The width follows the scene. */
  size?: number;
  gearA?: Id[]; gearB?: Id[];
  expressions?: [Expression, Expression];
  /** Decides which of two look-alikes gets the swapped trim, the same on both phones. */
  ids?: [MemberId, MemberId];
  /** Default true: two heroes in nearly the same shade are drawn with one trim swapped. Nothing is saved. */
  autoTrim?: boolean;
  /** 'pulling' only: 0 slack .. 100 taut, default 60. */
  tension?: number;
  /** 'pulling' only: the line glows amber. */
  lit?: boolean;
  title?: string;
  animate?: boolean;
}

export function HeroPair(p: HeroPairProps): JSX.Element {
  const uid = useUid();
  const reduced = useReducedMotion();
  const scene: PairScene = Object.hasOwn(PAIR_WIDTH, p.scene) ? p.scene : 'side-by-side';
  const size = px(p.size, 120);
  const [first, second] = [normalizeLook(p.a), normalizeLook(p.b)];
  const [a, b] = p.autoTrim === false ? [first, second] : autoTrimmed(first, second, p.ids);
  const tree = composePair({
    a, b, scene, uid, gearA: p.gearA ?? [], gearB: p.gearB ?? [], tension: p.tension ?? TENSION, lit: p.lit === true,
    animate: p.animate !== false && !reduced && size >= STILL_UNDER, ...(p.expressions ? { expressions: p.expressions } : {}),
  });
  return (
    <svg {...rootProps(tree)} {...a11y(p.title)} width={(size * PAIR_WIDTH[scene]) / 64} height={size}>
      {p.title && <title>{p.title}</title>}
      {inside(tree)}
    </svg>
  );
}

/** "No Tender here yet": an open outline with a loop of line for a face. An invitation, never a gap. */
export function HeroSilhouette(p: { size?: number; title?: string }): JSX.Element {
  const size = px(p.size, 96);
  return (
    <svg {...a11y(p.title)} width={size} height={size} viewBox="0 0 64 64" overflow="visible" fill="none"
      stroke="var(--oh-line-strong)" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round">
      {p.title && <title>{p.title}</title>}
      <ellipse cx={32} cy={58.5} rx={13} ry={2.6} fill="rgb(var(--oh-shadow-rgb) / 0.12)" stroke="none" />
      <g strokeDasharray="3 2.6">
        <path d="M22.4 31.4C16 37 18 53 25 53.4 29 54.4 36 54.4 40 53.4 47 53 49 37 42.8 31.4" fill="var(--oh-surface-2)" fillOpacity={0.6} />
        <path d="M21.6 21.6C21.4 14.6 26 11 32.6 11S44 14.6 44.1 20.8 39.4 31 32.6 31 21.8 28 21.6 21.6Z" fill="var(--oh-surface-2)" fillOpacity={0.6} />
        <path d="M25.6 13.4C24.4 9.6 26.6 8.4 28.6 8.6S32 9.6 31.8 11M35.6 11.2C35.8 8.6 37.6 8 39 8.4S41.6 10.4 41 13.4" />
        <path d="M23 57.6C22 54.6 25 53.6 27.4 53.6S32 55 32 57.6ZM33 57.6C32.6 54.8 35 53.6 37.4 53.6S42.4 55 42.4 57.6Z" />
      </g>
      <path stroke="var(--oh-primary)" strokeWidth={1.8}
        d="M26.4 24.4C29 25.4 31.4 24.2 33 22 34.6 19.8 34.6 17.2 32.8 17.2S30.8 19.8 32.6 22C34.4 24.2 37 25.2 39.6 24" />
    </svg>
  );
}

/** A still portrait as a cached `<img>`, for rows in long lists. */
export function HeroThumb(p: { look: HeroLook; gearArt?: Id[]; size?: number; title?: string }): JSX.Element {
  const size = px(p.size, 32);
  return <img width={size} height={size} alt={p.title ?? ''} src={heroThumbUrl(p.look, p.gearArt ?? [])} draggable={false} />;
}
