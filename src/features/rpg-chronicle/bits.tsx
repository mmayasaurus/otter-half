// Small drawings and pieces that several pages of the book share.
import type { JSX } from 'react';
import {
  Cable, Coffee, CookingPot, Feather, Fish, Flag, Gift, Grip, KeyRound, Lightbulb, MailCheck, PackageCheck, Sailboat, Signpost, Spline, Star, TrendingUp, UserPlus, Wrench,
  type LucideIcon,
} from 'lucide-react';
import { cx, formatDate } from '@/core/ui';
import { NodeGlyph } from '@/kits/rpg-art';
import type { NodeKind } from '@/kits/rpg-engine';

const STOPS: Readonly<Record<string, NodeKind>> = {
  'run.untangle': 'untangle', 'run.knotty': 'knotty', 'run.snarl': 'snarl', 'run.scene': 'scene', 'run.tieup': 'tieup', 'run.camp': 'camp', 'run.regroup': 'camp',
};
const SIGNS: Readonly<Record<string, LucideIcon>> = {
  'hero.sworn': UserPlus, 'expedition.set-out': Sailboat, 'level.up': TrendingUp, 'splice.first': Spline, 'line.tied': Cable, 'star.named': Star,
  'station.built': Wrench, 'gift.given': Gift, 'twokey.made': KeyRound, 'errand.back': PackageCheck, errand: MailCheck, 'kettle.answered': Coffee,
  'waymark.left': Signpost, 'fray.held': Grip, 'galley.page': CookingPot, 'fish.first': Fish, 'path.taken': Flag, 'knack.picked': Lightbulb,
};

/** What kind of moment it was, as a small drawing. The line beside it says the same in words. */
export function KindGlyph({ kind, size = 36 }: { kind: string; size?: number }): JSX.Element {
  const stop = STOPS[kind];
  if (stop) return <NodeGlyph kind={stop} state="next" size={size} />;
  const Sign = SIGNS[kind] ?? Feather;
  return (
    <span className="chron-sign" style={{ width: size, height: size }} aria-hidden="true"><Sign size={Math.round(size * 0.52)} strokeWidth={2.2} /></span>
  );
}

/** The calendar day and nothing else: no "today", no weekday, nothing that counts how long it has been. */
export const day = (at: number): string => formatDate(at);

/** Something written in the margin, slightly askew. */
export function Margin({ children, className }: { children: string; className?: string }): JSX.Element {
  return <p className={cx('chron-margin', className)}><Feather size={16} aria-hidden="true" className="mt-1 shrink-0" /><span>{children}</span></p>;
}

export const upper = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
