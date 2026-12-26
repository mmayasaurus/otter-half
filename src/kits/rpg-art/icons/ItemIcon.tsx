import type { JSX } from 'react';
import { hash32 } from '@/kits/rpg-engine';
import type { Id, Rarity } from '@/kits/rpg-engine';
import { useReducedMotion } from '@/core/fx';
import { gearInfo } from '../gear-index';
import { px, toReact, useUid } from '../render';
import { armNodes, gearVars, isDarkGear } from '../rig/dress';
import { GEAR_ART } from '../shapes/gear';
import { PARCEL, PARCEL_TINTS } from '../shapes/materials';
import { TORSO } from '../shapes/shared';
import { Art, Icon } from './glyphs';

const warned = new Set<Id>();
/** The gear drawing for an art id, or undefined (then the icon is a wrapped parcel). */
export function resolveGearArt(id: Id): { id: Id; shape: Id } | undefined {
  const info = gearInfo(id);
  if (info) return { id: info.id, shape: info.shape };
  if (import.meta.env.DEV && !warned.has(id)) {
    warned.add(id);
    console.warn(`rpg-art: no picture for "${id}", drawing a parcel`);
  }
  return undefined;
}

/** The kit's own trim colour for "matching" gear shown without its wearer. */
const PLAIN_TRIM = '#2F7F86';
const TOKEN = ['var(--oh-line-strong)', 'var(--oh-primary)', 'var(--oh-pearl)', 'var(--oh-shell)'] as const;
const CUT = 'M7 1.8H25L30.2 7V25L25 30.2H7L1.8 25V7Z';

function Frame({ rarity, uid, still }: { rarity: Rarity; uid: string; still: boolean }): JSX.Element {
  const c = TOKEN[rarity];
  const box = (inset: number, r: number, extra: Record<string, string | number> = {}) => (
    <rect x={inset} y={inset} width={32 - 2 * inset} height={32 - 2 * inset} rx={r} fill="none" stroke={c} {...extra} />
  );
  if (rarity === 0) return box(1.4, 6.5, { fill: 'var(--oh-surface-2)', strokeWidth: 1.1 });
  if (rarity === 1) return <>{box(1.2, 6.8, { fill: 'var(--oh-surface-2)', strokeWidth: 1.2 })}{box(3.4, 4.8, { strokeWidth: 0.9 })}</>;
  if (rarity === 2) {
    return (
      <>
        <path d={CUT} fill="var(--oh-surface-2)" stroke={c} strokeWidth={1.7} />
        {[[4.6, 4.6], [27.4, 4.6], [4.6, 27.4], [27.4, 27.4]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r={1.2} fill={c} />)}
      </>
    );
  }
  const id = `rpga-${uid}-storied`;
  return (
    <>
      <defs>
        <radialGradient id={id}><stop offset={0} stopColor={c} stopOpacity={0.42} /><stop offset={1} stopColor={c} stopOpacity={0.08} /></radialGradient>
      </defs>
      {box(1.9, 6, { fill: 'var(--oh-surface-2)', stroke: 'none' })}
      {box(1.9, 6, { fill: `url(#${id})`, strokeWidth: 3 })}
      {box(1.9, 6, { stroke: 'var(--oh-surface)', strokeWidth: 1.7, strokeDasharray: '1.7 2', strokeLinecap: 'butt' })}
      <g transform="translate(16 2.4)">
        <path className={still ? undefined : 'rpga-anim-twinkle'} d="M0-3.4 1.1-1.1 3.6-.9 1.7 .8 2.3 3.2 0 1.9-2.3 3.2-1.7 .8-3.6-.9-1.1-1.1Z" fill={c} stroke="var(--oh-surface)" strokeWidth={0.9} paintOrder="stroke" />
      </g>
    </>
  );
}

/**
 * An item with its rarity frame, upgrade pips and Twin mark. Pass `art={base.art}`; `baseId` is only used without it.
 * The caller's `title` names the item, its rarity and its upgrades.
 */
export function ItemIcon(p: { baseId: Id; art?: Id; rarity?: Rarity; plus?: number; twin?: boolean; size?: number; title?: string }): JSX.Element {
  const uid = useUid();
  const reduced = useReducedMotion();
  const size = px(p.size, 48);
  const asked = p.art ?? p.baseId;
  const found = resolveGearArt(asked);
  const rarity: Rarity = p.rarity === 1 || p.rarity === 2 || p.rarity === 3 ? p.rarity : 0;
  const plus = Math.min(5, Math.max(0, Math.floor(p.plus ?? 0) || 0));
  const still = reduced || size < 40;
  let picture: JSX.Element;
  if (found) {
    const art = GEAR_ART[found.shape]!;
    const [scale, turn, dx, dy] = art.icon;
    const vars = { ...gearVars(found.id, PLAIN_TRIM), '--rpg-trim': PLAIN_TRIM };
    // A scarf is drawn larger than the frame could hold a torso.
    const torso = gearInfo(found.id)!.slot === 'garb' && !art.hat && !art.on && scale <= 1;
    picture = (
      <g transform={`translate(16 ${plus ? 15 : 16}) rotate(${turn}) scale(${scale}) translate(${dx} ${dy})`}>
        {torso && <path d={TORSO} fill="none" stroke="var(--oh-line-strong)" strokeWidth={1} strokeDasharray="1.6 1.8" opacity={0.7} />}
        <g className={isDarkGear(found.id, PLAIN_TRIM) ? 'rpga-rim-item' : undefined}>
          {art.back && <Art list={art.back} vars={vars} />}
          <Art list={art.parts} vars={vars} />
          {art.sleeves && <g style={{ '--rpg-ink': '#3A2E2A', ...vars } as Record<string, string>} stroke="var(--rpg-ink)" strokeWidth={1.4} paintOrder="stroke">{armNodes().map(toReact)}</g>}
        </g>
      </g>
    );
  } else {
    picture = <Art list={PARCEL} vars={{ '--g1': PARCEL_TINTS[hash32(String(asked)) % 5]! }} transform="translate(16 16)" />;
  }
  return (
    <Icon size={size} box={32} title={p.title} overflow="visible" data-art={found ? found.id : 'parcel'} data-rarity={rarity}>
      <Frame rarity={rarity} uid={uid} still={still} />
      {picture}
      {Array.from({ length: plus }, (_, i) => {
        const x = 16 + (i - (plus - 1) / 2) * 3;
        const look = { fill: 'var(--oh-shell)', stroke: 'var(--oh-surface)', strokeWidth: 1.4, paintOrder: 'stroke' };
        return i < 3
          ? <circle key={i} data-pip="disc" cx={x} cy={27.6} r={1.1} {...look} />
          : <path key={i} data-pip="diamond" d={`M${x} 25.8 ${x + 1.5} 27.6 ${x} 29.4 ${x - 1.5} 27.6Z`} {...look} />;
      })}
      {p.twin && (
        <g data-twin="" fill="none" transform="translate(6 21.8)">
          {['var(--oh-surface)', 'var(--oh-accent)'].map((stroke, i) => (
            <g key={stroke} stroke={stroke} strokeWidth={i ? 1.4 : 3.6}><circle cx={-1.5} cy={0} r={2.5} /><circle cx={1.9} cy={0} r={2.5} /></g>
          ))}
        </g>
      )}
    </Icon>
  );
}
