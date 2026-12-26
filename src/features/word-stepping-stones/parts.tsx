// Pieces every crossing is drawn with (spec 3.3, 3.7 and 8): stones, water, ears, badges and the small notices.
import type { CSSProperties, ReactNode } from 'react';
import { WifiOff } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { useConnection, useMe, usePartner } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { Badge, Button, Card, OtterAvatar, cx } from '@/core/ui';
import type { Word } from '@/kits/word-kit';
import { OwnerBadge } from '@/kits/word-play-kit';
import { GRADE_NAME, count, t, up } from './copy';
import { changedAt } from './rules';
import type { EarsRead, Grade } from './rules';
import './ss.css';

export function OfflineChip() {
  const { online } = useConnection();
  return online ? null : <Badge icon={WifiOff} tone="warn">Offline</Badge>;
}

/** Why "Lay stone" is resting: the dictionary is on its way, or could not be fetched. */
export function DictNote({ status, retry }: { status: 'loading' | 'ready' | 'error'; retry: () => void }) {
  if (status === 'ready') return null;
  if (status === 'loading') return <p role="status" className="animate-pulse py-1 text-center text-sm text-ink-2 motion-reduce:animate-none">{t('dictLoading')}</p>;
  return (
    <Card variant="flat" padded="sm" className="mx-3 my-1 flex items-center gap-3">
      <p role="alert" className="min-w-0 flex-1 text-sm text-ink">{t('dictError')}</p>
      <Button size="sm" variant="secondary" onClick={retry}>Retry</Button>
    </Card>
  );
}

const PEBBLES = ['58% 42% 55% 45% / 60% 55% 45% 40%', '45% 55% 42% 58% / 52% 60% 40% 48%', '55% 45% 60% 40% / 45% 52% 48% 55%', '42% 58% 50% 50% / 55% 46% 54% 45%'];

export interface StoneProps {
  word: Word;
  /** The word it was made from: the changed letter is bold and underlined. */
  from?: Word;
  index?: number;
  size?: 'md' | 'fill';
  bank?: boolean;
  target?: boolean;
  owner?: string;
}

/** One word on a pebble (or a strip of sand). Decoration for the eye: whoever places it says the word aloud. */
export function Stone({ word, from, index = 0, size = 'md', bank, target, owner }: StoneProps) {
  const changed = from ? changedAt(from, word) : -1;
  return (
    <span aria-hidden="true" className="ss-stone" data-size={size} data-bank={bank} data-target={target} style={bank ? undefined : { borderRadius: PEBBLES[index % PEBBLES.length] }}>
      {[...word].map((ch, i) => <span key={i} className="ss-ch" data-changed={i === changed}>{ch.toUpperCase()}</span>)}
      {owner && <span className="ml-1 flex-none"><OwnerBadge owner={owner} size="xs" /></span>}
    </span>
  );
}

export function stoneLabel(n: number, word: Word, from: Word, ownerName?: string): string {
  return `Stone ${n}, ${up(word)}${ownerName ? `, laid by ${ownerName}` : ''}, changed letter ${changedAt(from, word) + 1}`;
}

/** A band of water. `ripple` counts the stones that went in: each new one sends out two rings. */
export function WaterBand({ ripple = 0, className, children }: { ripple?: number; className?: string; children?: ReactNode }) {
  const still = useReducedMotion();
  return (
    <div className={cx('ss-water', className)}>
      <svg className={cx('ss-wave', !still && 'ss-drift')} viewBox="0 0 400 8" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 4q10-6 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0" fill="none" stroke="currentColor" strokeWidth="3" />
      </svg>
      {!still && ripple > 0 && <span key={ripple} aria-hidden="true"><i className="ss-ring" /><i className="ss-ring" /></span>}
      {children}
    </div>
  );
}

/** The otter's head: ears up for warmer, flat for colder, level for the same, a tilt when it has no idea. */
export function EarsOtter({ read, size = 32 }: { read: EarsRead | null; size?: number }) {
  return (
    <svg className="ss-ears flex-none" data-read={read ?? undefined} width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <g fill="#8a6246">
        <ellipse className="ss-ear" data-side="l" cx="10" cy="13" rx="4.5" ry="6" />
        <ellipse className="ss-ear" data-side="r" cx="30" cy="13" rx="4.5" ry="6" />
        <ellipse cx="20" cy="23" rx="15" ry="13" />
      </g>
      <ellipse cx="20" cy="28" rx="9.5" ry="7.5" fill="#f0dcc2" />
      <g fill="#33231a">
        <circle cx="13.5" cy="21" r="1.9" /><circle cx="26.5" cy="21" r="1.9" />
        <ellipse cx="20" cy="25.5" rx="2.6" ry="1.9" />
      </g>
      <path d={read === 'colder' ? 'M16.5 31.5q3.5-2 7 0' : 'M16 29.5q4 4 8 0'} fill="none" stroke="#33231a" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

const GRADE_TONE: Record<Grade, 'good' | 'shell' | 'primary' | undefined> = { dry: 'good', damp: 'primary', splashy: 'primary', soggy: undefined, swam: undefined };
const GRADE_ICON: Record<Grade, string> = { dry: '🐾', damp: '💧', splashy: '💦', soggy: '🧺', swam: '🏊' };
export const GradeBadge = ({ grade }: { grade: Grade }) => <Badge tone={GRADE_TONE[grade]} icon={GRADE_ICON[grade]}>{GRADE_NAME[grade]}</Badge>;

/** The help a crossing had. Never a judgement, always shown. */
export function HelpBadges({ ears, gifts, partner }: { ears: boolean; gifts: number; partner: string }) {
  if (!ears && gifts === 0) return null;
  return (
    <span className="flex flex-wrap justify-center gap-1.5">
      {ears && <Badge icon="👂">Otter's ears</Badge>}
      {gifts > 0 && <Badge icon="🪨">{`stone from ${partner} ×${gifts}`}</Badge>}
    </span>
  );
}

export interface RouteProps {
  start: Word;
  path: readonly Word[];
  target: Word;
  /** Member ids, one per stone. */
  owners?: readonly string[];
  /** An unfinished meet: the stones from the other bank, in order towards it. */
  tail?: readonly Word[];
  /** Draws the paw link above this stone. */
  linkAt?: number;
  /** Words to pulse: both routes went over them. */
  twins?: ReadonlySet<Word>;
  /** Lays the stones one by one. */
  play?: boolean;
}

/** A whole route in a column, bank to bank. Without the last word there is a gap before the far bank. */
export function Route({ start, path, target, owners, tail = [], linkAt, twins, play }: RouteProps) {
  const members = [useMe(), usePartner()];
  const across = path[path.length - 1] === target;
  const slot = (i: number) => ({ className: cx('block w-full', play && 'ss-in'), style: { '--ss-i': i } as CSSProperties });
  return (
    <ol className="flex w-full flex-col items-center gap-1.5">
      <li {...slot(0)} aria-label={`Near bank, ${up(start)}`}><Stone word={start} size="fill" bank /></li>
      {path.map((word, i) => {
        const owner = owners?.[i];
        return (
          <li key={`${i}-${word}`} {...slot(i + 1)} aria-label={stoneLabel(i + 1, word, path[i - 1] ?? start, members.find((m) => m?.id === owner)?.name)}>
            {linkAt === i && <span className="mb-1.5 block text-center text-sm leading-none" role="img" aria-label="Paws linked here">🐾💛🐾</span>}
            <span className={cx('block', play && twins?.has(word) && word !== target && 'ss-twin')}>
              <Stone word={word} from={path[i - 1] ?? start} index={i} size="fill" target={word === target} owner={owner} />
            </span>
          </li>
        );
      })}
      {!across && (
        <>
          <li aria-label="A gap in the water" className="h-6 w-0 border-l-2 border-dashed border-line-strong" />
          {tail.map((word, i) => (
            <li key={`t${i}-${word}`} {...slot(path.length + i)} aria-label={`From the far bank, ${up(word)}`}>
              <Stone word={word} from={tail[i + 1] ?? target} index={i} size="fill" owner={owners?.[path.length + i]} />
            </li>
          ))}
          <li {...slot(path.length + tail.length + 1)} aria-label={`Far bank, ${up(target)}`}><Stone word={target} size="fill" bank /></li>
        </>
      )}
    </ol>
  );
}

/** Who crossed, and in what state: dry otters hop on the far bank, swimmers show only their heads. */
export function Arrival({ grade, who, play }: { grade: Grade; who: readonly (Member | null)[]; play: boolean }) {
  const still = useReducedMotion();
  const swam = grade === 'swam';
  return (
    <div className="relative h-24 w-full overflow-hidden rounded-card bg-surface-2" aria-hidden="true">
      <div className={cx('absolute inset-x-0 flex justify-center gap-1', swam ? 'top-7' : 'top-1')}>
        {who.map((m, i) => (
          <span key={m?.id ?? i} style={{ animationDelay: `${i * 0.18}s` }} className={cx(!still && (swam ? 'ss-bob' : play && 'ss-hop'))}>
            <OtterAvatar look={m?.otter} size={78} mood={grade === 'dry' ? 'excited' : 'happy'} animated={!still} />
          </span>
        ))}
      </div>
      <WaterBand className={cx('absolute inset-x-0 bottom-0', swam ? 'h-11' : 'h-4')} />
    </div>
  );
}

export const StepLine = ({ steps, par }: { steps: number; par: number }) => (
  <span className="nums font-display text-lg font-bold text-ink">{count(steps, 'step')} · par {par}</span>
);
