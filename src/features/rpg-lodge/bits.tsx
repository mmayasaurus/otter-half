// Small drawings and pieces that several screens share.
import type { JSX, ReactNode } from 'react';
import { BedDouble, CookingPot, Flame, Hammer, Map as MapIcon, Sprout } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cx } from '@/core/ui';
import { MaterialIcon } from '@/kits/rpg-art';
import { LooseEnd, NpcPortrait, hasWorldArt } from '@/kits/rpg-art-world';
import type { ContentIndex, Id } from '@/kits/rpg-engine';
import type { StationId } from '@/kits/rpg-save';
import { looseEndOf } from './adapters';

export const STATION_ICON: Record<StationId, LucideIcon> = {
  'workbench': Hammer, 'galley': CookingPot, 'chart-table': MapIcon, 'glasshouse': Sprout, 'bunkroom': BedDouble, 'hearth': Flame,
};

/** Five knots, tied so far. Always beside the same fact in words. */
export function Pips({ level }: { level: number }): JSX.Element {
  return (
    <svg width="62" height="12" viewBox="0 0 62 12" aria-hidden="true" className="flex-none text-adventure">
      <path d="M1 6H61" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.45" />
      {[0, 1, 2, 3, 4].map((i) => (
        <circle key={i} cx={7 + i * 12} cy="6" r="4" fill={i < level ? 'currentColor' : 'var(--oh-surface)'} stroke="currentColor" strokeWidth="1.5" />
      ))}
    </svg>
  );
}

/** One color when one of us did it, two when we both did. */
export function RopeMark({ both }: { both: boolean }): JSX.Element {
  return (
    <svg width="34" height="12" viewBox="0 0 34 12" aria-hidden="true" className="flex-none" fill="none" strokeWidth="3" strokeLinecap="round">
      <path d="M2 4C8 4 9 9 16 9S25 4 32 4" stroke="var(--oh-adventure)" />
      <path d="M2 9C8 9 9 4 16 4S25 9 32 9" stroke={both ? 'var(--oh-together)' : 'var(--oh-adventure)'} />
    </svg>
  );
}

export function PaperFlag({ unfurl }: { unfurl?: boolean }): JSX.Element {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" className="flex-none">
      <path d="M5 2V24" stroke="var(--oh-line-strong)" strokeWidth="2.4" strokeLinecap="round" />
      <path className={cx(unfurl && 'lodge-unfurl')} d="M6 3.500C11 1.500 15 6 23 3.500L19.500 9L23 14C15 16.500 11 12 6 14Z" fill="var(--oh-together)" stroke="var(--oh-surface)" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}

/** A peg where a coat was. */
export function CoatPeg({ swing, children }: { swing?: boolean; children?: ReactNode }): JSX.Element {
  return (
    <span className="relative block size-16 flex-none" aria-hidden="true">
      <svg viewBox="0 0 64 64" className="absolute inset-0 size-full">
        <path d="M8 12H56" stroke="var(--oh-line-strong)" strokeWidth="7" strokeLinecap="round" />
        <circle cx="14" cy="12" r="1.500" fill="var(--oh-surface)" /><circle cx="50" cy="12" r="1.500" fill="var(--oh-surface)" />
        <g className={cx(swing && 'lodge-swing')}>
          <path d="M32 12V21C32 27 41 27 41 20.500" fill="none" stroke="var(--oh-ink-2)" strokeWidth="3.200" strokeLinecap="round" />
          <circle cx="41" cy="20" r="2.600" fill="var(--oh-ink-2)" />
          <path d="M33 27V35" stroke="var(--oh-line-strong)" strokeWidth="1.200" strokeDasharray="2 2.500" />
        </g>
      </svg>
      <span className="absolute inset-x-0 bottom-0 flex justify-center">{children}</span>
    </span>
  );
}

export function DocketGlyph({ size = 34 }: { size?: number }): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" aria-hidden="true" className="flex-none">
      <path d="M7 5L27 4L28 29L6 30Z" fill="var(--oh-surface)" stroke="var(--oh-ink-2)" strokeWidth="1.600" strokeLinejoin="round" />
      <path d="M11 14H23M11 18.500H22M11 23H18" stroke="var(--oh-line-strong)" strokeWidth="1.600" strokeLinecap="round" />
      <circle cx="17" cy="6.500" r="3" fill="var(--oh-accent)" /><circle cx="16" cy="5.500" r="0.900" fill="var(--oh-surface)" />
    </svg>
  );
}

export function ItemGlyph({ id, size = 28 }: { id: Id; size?: number }): JSX.Element {
  if (id !== 'shells') return <MaterialIcon id={id} size={size} />;
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" className="flex-none">
      <path d="M14 24L10.500 24C10.500 22 9 21 7 19.500C3 16.500 3 9 8 6C11.500 3.800 16.500 3.800 20 6C25 9 25 16.500 21 19.500C19 21 17.500 22 17.500 24Z" fill="var(--oh-shell-soft)" stroke="var(--oh-shell)" strokeWidth="1.700" strokeLinejoin="round" />
      <path d="M14 23V5.500M11.500 22L7.500 8M16.500 22L20.500 8" fill="none" stroke="var(--oh-shell)" strokeWidth="1.300" strokeLinecap="round" />
    </svg>
  );
}

// ---- people ---------------------------------------------------------------------------------------------------------

const Tick = ({ size }: { size: number }): JSX.Element => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r="31" fill="var(--oh-shell-soft)" />
    <path d="M14 25C26 22.500 40 22.500 51 25L49.500 48C38 50.500 26 50.500 15.500 48Z" fill="var(--oh-surface-2)" stroke="var(--oh-ink-2)" strokeWidth="2.200" strokeLinejoin="round" />
    <path d="M32 23.500V49.500M14.500 35C26 33 40 33 50.500 35" stroke="var(--oh-accent)" strokeWidth="2.600" />
    <path d="M32 23C27 13 17 17 22 22C24.500 24 29 23.500 32 23ZM32 23C37 13 47 17 42 22C39.500 24 35 23.500 32 23Z" fill="none" stroke="var(--oh-accent)" strokeWidth="2.600" strokeLinejoin="round" />
    <path d="M24 41.500Q26 39.500 28 41.500M37 41.500Q39 39.500 41 41.500" fill="none" stroke="var(--oh-ink)" strokeWidth="2" strokeLinecap="round" />
  </svg>
);
const Bowl = ({ size }: { size: number }): JSX.Element => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
    <circle cx="32" cy="32" r="31" fill="var(--oh-cove-soft)" />
    <path d="M19 16H45C55 23 56 44 44 52H20C8 44 9 23 19 16Z" fill="var(--oh-surface)" stroke="var(--oh-cove)" strokeWidth="2.200" strokeLinejoin="round" />
    <path d="M13.500 28C20 25.500 25 30 32 28S44 25.500 50.500 28C52 37 50 46 43.500 50.500H20.500C14 46 12 37 13.500 28Z" fill="var(--oh-cove)" opacity="0.32" />
    <path d="M22 39C25 32.500 36 31 42 38.500L47.500 34.500L46.500 43.500L42 40.500C36 46.500 26 46 22 39Z" fill="var(--oh-play)" stroke="var(--oh-ink-2)" strokeWidth="1.500" strokeLinejoin="round" />
    <circle cx="28" cy="38" r="1.700" fill="var(--oh-ink)" /><path d="M25.500 35.300L30 36.200" stroke="var(--oh-ink)" strokeWidth="1.400" strokeLinecap="round" />
  </svg>
);
/** Two who are not folk: drawn here for as long as the art kit has no picture of its own. */
const OWN: Record<Id, (p: { size: number }) => JSX.Element> = { 'unclaimed-parcel': Tick, 'the-wrasse': Bowl };

export function LodgerPortrait({ who, index, size = 56 }: { who: { id: Id; art: Id; name: string }; index: ContentIndex | null; size?: number }): JSX.Element {
  const end = looseEndOf(index, who.id);
  const Own = hasWorldArt(who.art) ? undefined : OWN[who.id];
  return (
    <span className="grid flex-none place-items-center overflow-hidden rounded-full bg-surface-2" style={{ width: size, height: size }} aria-hidden="true">
      {end ? <LooseEnd defId={end.id} family={end.family} tier={end.tier} art={end.art} mood="settled" size={Math.round(size * 0.94)} decorative still />
        : Own ? <Own size={size} /> : <NpcPortrait npcId={who.art} size={size} decorative still />}
    </span>
  );
}
