// ● ■ ◇: who is who wherever a record appears, by shape first and colour second (spec 4.6).
import { cx } from '@/core/ui';
import type { Member } from '@/core/sdk';
import type { GameRecord } from '../logic/records';
import type { Pair } from '../data/useHub';

type MarkKind = 'first' | 'second' | 'draw';

export function Mark({ kind, color, size = 12, className }: { kind: MarkKind; color?: string; size?: number; className?: string }) {
  const style = kind === 'draw' ? undefined : { fill: color, stroke: 'currentColor' };
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" className={cx('inline-block shrink-0 text-ink', className)} strokeWidth="1.4">
      {kind === 'first' && <circle cx="8" cy="8" r="6.6" style={style} />}
      {kind === 'second' && <rect x="1.7" y="1.7" width="12.6" height="12.6" rx="2.6" style={style} />}
      {kind === 'draw' && <path d="M8 1.4 14.6 8 8 14.6 1.4 8Z" className="fill-surface-2 stroke-ink-2" strokeWidth="1.8" strokeLinejoin="round" />}
    </svg>
  );
}

export const markOf = (pair: Pair, id: string): MarkKind => (id === pair[0].id ? 'first' : id === pair[1].id ? 'second' : 'draw');

export function MemberMark({ pair, member, size }: { pair: Pair; member: Member; size?: number }) {
  return <Mark kind={markOf(pair, member.id)} color={member.color} size={size} />;
}

/** ● 4 – 2 ■ */
export function ScoreLine({ pair, wins, size = 12 }: { pair: Pair; wins: Record<string, number>; size?: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 tabular-nums">
      <MemberMark pair={pair} member={pair[0]} size={size} />
      <span>
        {wins[pair[0].id] ?? 0} – {wins[pair[1].id] ?? 0}
      </span>
      <MemberMark pair={pair} member={pair[1]} size={size} />
    </span>
  );
}

/** "Sam 4 · Robin 2 · 1 drawn"; a line may break between the parts, never inside one. */
export function winsText(pair: Pair, wins: Record<string, number>, draws: number): string {
  const parts = pair.map((m) => `${m.name}\u00a0${wins[m.id] ?? 0}`);
  if (draws > 0) parts.push(`${draws}\u00a0drawn`);
  return parts.join(' · ');
}

/** What one game's row says: the versus score, or what else the two of you have played of it. */
export function recordText(pair: Pair, g: GameRecord): string {
  if (g.played > 0) return winsText(pair, g.wins, g.draws);
  if (g.headStart.played > 0) return `${g.headStart.played} with a Head Start`;
  if (g.team.played > 0) return `${g.team.won} won of ${g.team.played} against the Tide`;
  return `Finished together ${g.together === 1 ? 'once' : `${g.together} times`}`;
}
