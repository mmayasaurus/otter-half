// Small shared pieces: the glyph of a stop, line drawings, the pair, and how a refused write is told.
import type { JSX, ReactNode } from 'react';
import { toast } from '@/core/ui';
import { HeroPair, HeroPortrait, NodeGlyph } from '@/kits/rpg-art';
import { FrayMascot, LooseEnd } from '@/kits/rpg-art-world';
import type { HeroLook, MapNode } from '@/kits/rpg-engine';
import { RpgError, rpgErrorLine } from '@/kits/rpg-save';
import type { Foe } from '../logic/adapt';
import type { Crew } from '../road';

/** Says why a write was refused, in one friendly line. A stale one says nothing: the screen has moved on by itself. */
export function tellError(err: unknown): void {
  if (err instanceof RpgError) {
    if (err.reason !== 'stale') toast(rpgErrorLine(err.reason), { key: 'rpg-expedition' });
    return;
  }
  console.error('[rpg-expedition]', err);
  toast(rpgErrorLine('invalid'), { key: 'rpg-expedition' });
}

const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
export const FlagIcon = ({ size = 16 }: { size?: number }): JSX.Element =>
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...line}><path d="M6 21V4M6 4.5h11.5l-3 4 3 4H6" /></svg>;
export const RingsIcon = ({ size = 16 }: { size?: number }): JSX.Element =>
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...line}><circle cx="9" cy="12" r="5.5" /><circle cx="15" cy="12" r="5.5" /></svg>;
export const KnotIcon = ({ size = 16 }: { size?: number }): JSX.Element =>
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...line}><path d="M3 15c6 0 8-9 12-9 4.5 0 4.5 6 0 6-4 0-6-6-9-4.5C3 9 5 18 21 17" /></svg>;
export const ShellIcon = ({ size = 18 }: { size?: number }): JSX.Element => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 21 4 13C2.5 7 7 3 12 3s9.5 4 8 10Z" fill="var(--oh-shell-soft)" stroke="var(--oh-ink)" strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M12 20V4M12 20 7.5 5.5M12 20l4.5-14.5" stroke="var(--oh-ink-2)" strokeWidth="1.3" fill="none" />
  </svg>
);
export const PawIcon = ({ size = 18 }: { size?: number }): JSX.Element => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
    <path d="M6.8 17c0-3 2.4-5.6 5.2-5.6s5.2 2.6 5.2 5.6-2.2 3.4-5.2 3.4S6.8 20 6.8 17Z" /><circle cx="4.9" cy="11.4" r="2" /><circle cx="9.2" cy="6.7" r="2.1" /><circle cx="14.8" cy="6.7" r="2.1" /><circle cx="19.1" cy="11.4" r="2" />
  </svg>
);
export const GritIcon = ({ size = 18 }: { size?: number }): JSX.Element =>
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...line}><path d="m5 17 3-9 6-3 5 6-1 7Z" /><path d="m8 8 5 4 5-1M13 12l-1 6" /></svg>;
export const ListIcon = (): JSX.Element =>
  <svg width={22} height={22} viewBox="0 0 24 24" aria-hidden="true" {...line}><path d="M9 6h11M9 12h11M9 18h11M4.5 6v-.1M4.5 12v-.1M4.5 18v-.1" /></svg>;
export const ChartIcon = (): JSX.Element =>
  <svg width={22} height={22} viewBox="0 0 24 24" aria-hidden="true" {...line}><circle cx="7" cy="18" r="2.5" /><circle cx="17" cy="12" r="2.5" /><circle cx="8" cy="5.5" r="2.5" /><path d="M9 16.5 15 13.5M15 10.5 10 7" /></svg>;

export const Glyph = ({ node, state, size = 44 }: { node: Pick<MapNode, 'kind'>; state: 'ahead' | 'next' | 'here' | 'done'; size?: number }): JSX.Element =>
  <span aria-hidden="true" className="inline-grid flex-none place-items-center"><NodeGlyph kind={node.kind} state={state} size={size} /></span>;

/** Both heroes, seat a on the left; one hero and Fray when there is nobody else. */
export function Pair({ crew, gearA, gearB, size, scene = 'side-by-side' }: {
  crew: Pick<Crew, 'seats' | 'lookOf' | 'party' | 'me' | 'partner'>; gearA?: string[]; gearB?: string[]; size: number; scene?: 'side-by-side' | 'high-paw';
}): JSX.Element {
  const { seats, lookOf, party } = crew;
  const [a, b] = [lookOf(seats.a), seats.b ? lookOf(seats.b) : undefined];
  if (a && b && seats.b) return <HeroPair a={a} b={b} scene={scene} size={size} ids={[seats.a, seats.b]} {...(gearA ? { gearA } : {})} {...(gearB ? { gearB } : {})} />;
  const one: HeroLook | undefined = party.me?.look ?? a;
  return (
    <span className="inline-flex items-end">
      {one && <HeroPortrait look={one} size={Math.round(size * 0.8)} />}
      <FrayMascot mood="bouncy" size={Math.round(size * 0.6)} decorative still={size < 70} />
    </span>
  );
}

export const FoeRow = ({ foes, size = 72 }: { foes: readonly Foe[]; size?: number }): ReactNode => (foes.length === 0 ? null : (
  <ul className="flex flex-wrap justify-center gap-3">
    {foes.map((f, i) => (
      <li key={`${f.id}${i}`} className="flex w-24 flex-col items-center gap-1 text-center">
        <LooseEnd defId={f.id} family={f.family} tier={f.tier} art={f.art} name={f.name} mood="tangled" size={size} seed={`${f.id}${i}`} decorative still />
        <span className="text-sm leading-tight font-semibold">{f.name}</span>
      </li>
    ))}
  </ul>
));
