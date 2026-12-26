import type { JSX, ReactNode } from 'react';
import type { FoeIntent, LooseEndDef, SnarlDef, Unit, ContentIndex } from '@/kits/rpg-engine';
import { LooseEnd, SnarlFigure, type KnotView } from '@/kits/rpg-art-world';
import { TangleBar } from '@/kits/rpg-ui';
import { cx } from '@/core/ui';
import { say, T } from '../strings';
import { IntentTag } from './IntentTag';

export interface FoeSpotProps {
  unit: Unit; c: ContentIndex; name: string; size: number; intent?: FoeIntent; target: string;
  phase: number; knots: KnotView[]; windUpIn?: number;
  /** `null`: nothing is being aimed. */
  aim: { legal: boolean; chosen: boolean } | null;
  preview?: { min: number; max: number };
  watched?: string;
  settling: boolean; staggered: boolean; leaving: boolean; acting: boolean;
  delay?: number; label: string; edge?: number; compact?: boolean;
  onPress(at: HTMLElement): void;
  children?: ReactNode;
}

/** One Loose End or Snarl: a big button with everything that is true about it written on it. */
export function FoeSpot(p: FoeSpotProps): JSX.Element {
  const { unit: u, c, size, intent } = p;
  const gone = Boolean(u.away) && !p.leaving;
  const resting = Boolean(u.settled) && !p.settling;
  const px = resting && u.kind !== 'snarl' ? Math.round(size * 0.6) : size;
  const tangle = Math.round((Math.max(0, u.hp) * 100) / Math.max(1, u.maxHp));
  const def = u.kind === 'looseEnd' ? c.get<LooseEndDef>('looseEnd', u.defId) : undefined;
  const mood = u.settled ? (p.settling ? 'settling' : 'settled') : intent?.tell === 'windup' ? 'winding-up' : intent?.tell === 'none' ? 'wary' : 'tangled';
  return (
    <div
      className={cx('rpgb-foe', u.kind === 'snarl' && 'rpgb-foe--snarl')} data-uid={u.uid} data-gone={gone || undefined} data-leaving={p.leaving || undefined} data-acting={p.acting || undefined}
      style={{ ...(p.delay !== undefined && { animationDelay: `${p.delay}ms` }), ...(p.edge ? { translate: `${p.edge}px 0` } : {}) }} data-enter={p.delay !== undefined || undefined}
    >
      <button
        type="button" className="rpgb-foe__tap" aria-label={p.label} aria-pressed={p.aim ? p.aim.chosen : undefined} onClick={(e) => p.onPress(e.currentTarget)}
        data-aim={p.aim ? (p.aim.legal ? 'yes' : 'no') : undefined} data-chosen={p.aim?.chosen || undefined}
      >
        {intent && !u.settled && !u.away && <IntentTag intent={intent} target={p.target} tight={p.compact} />}
        <span className="rpgb-foe__art" style={{ width: u.kind === 'snarl' ? size : Math.max(px, 48) }}>
          {u.kind === 'snarl'
            ? <SnarlFigure snarlId={c.get<SnarlDef>('snarl', u.defId)?.art ?? u.defId} phase={p.phase} knots={p.knots} staggered={p.staggered} size={size} settled={Boolean(u.settled)} decorative {...(p.windUpIn !== undefined && { windUpIn: p.windUpIn })} />
            : <LooseEnd defId={u.defId} family={def?.family ?? 'ravels'} tier={def?.tier ?? 1} mood={mood} marks={u.marks.map((m) => m.id)} size={px} art={def?.art} tangle={tangle} tug={u.hp} seed={u.uid} decorative />}
        </span>
        {gone ? <span className="rpgb-plate text-xs font-bold text-ink-2">{say(T.wandered)}</span> : (
          <span className="rpgb-plate">
            <span className="block w-full truncate text-center text-xs leading-tight font-bold">{p.name}</span>
            {resting ? <span className="block text-center text-xs leading-tight text-ink-2">{say(T.settledWord)}</span>
              : <TangleBar value={u.hp} max={u.maxHp} size="sm" {...(p.preview && { preview: p.preview })} />}
          </span>
        )}
        {p.watched && <span className="rpgb-watched" aria-hidden="true">{p.watched}</span>}
      </button>
      {p.children}
    </div>
  );
}
