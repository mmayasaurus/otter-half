// Small shared pieces: stars, the comfort wave, the paired pin, a speech bubble and the two star columns.
import type { ReactNode } from 'react';
import { OtterAvatar, cx, type OtterMood } from '@/core/ui';
import type { Member } from '@/core/sdk';
import type { Comfort } from '../logic/constants';
import { copy } from '../content/copy';
import type { ProgressDoc } from '../logic/types';

export const fmt = (n: number): string => n.toLocaleString('en-US');
export const starsWord = (n: number): string => `${n} ${n === 1 ? 'star' : 'stars'}`;

const STAR = 'M12 2.8l2.8 5.9 6.4.8-4.7 4.5 1.2 6.4L12 17.2l-5.7 3.2 1.2-6.4L2.8 9.5l6.4-.8z';

/** The painted gold of stars, pins and flags. The shell token is a text colour and far too dark for art by day. */
const GOLD = '#F4B731';

export function StarIcon({ on, size = 24, className }: { on: boolean; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={cx('shrink-0', className)}>
      <path d={STAR} strokeLinejoin="round" strokeWidth={1.8}
        fill={on ? GOLD : undefined} className={on ? 'stroke-ink' : 'fill-surface-2 stroke-line-strong'} />
    </svg>
  );
}

export function StarRow({ n, size = 24, label }: { n: number; size?: number; label?: string }) {
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={label ?? starsWord(n)}>
      {[1, 2, 3].map((i) => <StarIcon key={i} on={i <= n} size={size} />)}
    </span>
  );
}

const CRESTS: Record<Comfort, number> = { calm: 1, rolling: 2, choppy: 3 };
/** One, two or three crests: calm, rolling, choppy. */
export function ComfortWave({ level, who }: { level: Comfort; who?: string }) {
  return (
    <svg viewBox="0 0 24 20" width={20} height={17} role="img" aria-label={`${who ? `${who} sailed ` : ''}${level} water`} className="text-ink-2">
      {Array.from({ length: CRESTS[level] }, (_, i) => (
        <path key={i} d={`M2 ${10 + (i - (CRESTS[level] - 1) / 2) * 6}c3-4 6-4 10 0s7 4 10 0`} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      ))}
    </svg>
  );
}

/** The gold pin with a small knot: both of you have cleared this one. */
export function GoldPin({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={cx('shrink-0 overflow-visible', className)}>
      <circle cx="12" cy="12" r="10" fill={GOLD} className="stroke-ink" strokeWidth="2" />
      <path d="M7.5 12c0-5 6-4 4.5 0s4.5 5 4.5 0-6-4-4.5 0-4.5 5-4.5 0z" fill="none" stroke="#22405C" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function NoteBubble({ member, note, mood = 'happy' }: { member: Member | null; note: ReactNode; mood?: OtterMood }) {
  return (
    <div className="flex items-end gap-2">
      <OtterAvatar look={member?.otter} size={48} mood={mood} />
      <p className="relative min-w-0 flex-1 break-words rounded-card rounded-bl-none border-2 border-line bg-surface px-3.5 py-2.5 text-sm">{note}</p>
    </div>
  );
}

/** Two columns, mine always on the left. Stacks when the text is scaled up on a narrow phone. */
export function StarColumns({ me, partner, mine, theirs, mineLine }: {
  me: Member; partner: Member | null; mine: ProgressDoc | undefined; theirs: ProgressDoc | undefined; mineLine?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap gap-3" data-testid="sgv-columns">
      <Column member={me} name="You" doc={mine} line={mineLine} />
      {partner ? <Column member={partner} name={partner.name} doc={theirs} comfort /> : (
        <div className="flex min-w-36 flex-1 flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-line px-3 py-4 text-center">
          <StarRow n={0} label="No stars yet" size={20} />
          <p className="text-sm text-ink-2">{copy.starsForTwo}</p>
        </div>
      )}
    </div>
  );
}

function Column({ member, name, doc, comfort, line }: { member: Member; name: string; doc: ProgressDoc | undefined; comfort?: boolean; line?: ReactNode }) {
  return (
    <div className="flex min-w-36 flex-1 flex-col items-center gap-1 rounded-card bg-surface px-3 py-3 text-center shadow-card">
      <OtterAvatar look={member.otter} size={44} mood={doc ? 'happy' : 'calm'} />
      <span className="flex max-w-full items-center gap-1.5">
        <span className="truncate font-bold">{name}</span>
        {comfort && doc && <ComfortWave level={doc.comfort} who={name} />}
      </span>
      {line ?? (doc ? (
        <>
          <StarRow n={doc.stars} size={22} />
          <span className="text-sm text-ink-2 nums">Best {fmt(doc.best)}</span>
        </>
      ) : <span className="py-1 text-sm text-ink-2">{copy.notSailed}</span>)}
    </div>
  );
}

/** The board in a bottle, floating off the top of the screen to my partner. */
export function SentBottle() {
  return (
    <svg viewBox="0 0 60 90" width={84} height={126} aria-hidden="true" className="sgv-bottle pointer-events-none fixed bottom-6 left-1/2 z-50">
      <path d="M24 6h12v16c0 6 14 8 14 24v30a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8V46c0-16 14-18 14-24z" fill="#CDEBF2" fillOpacity="0.85" stroke="#22405C" strokeWidth="3" strokeLinejoin="round" />
      <path d="M23 2h14v8H23z" fill="#C98F5A" stroke="#22405C" strokeWidth="3" strokeLinejoin="round" />
      {['#F0705A', '#4FA3D1', '#F4C95D', '#6CBF7E', '#B48BE0', '#F0705A', '#F4C95D', '#4FA3D1', '#6CBF7E'].map((c, i) => (
        <rect key={i} x={16 + (i % 3) * 10} y={46 + Math.floor(i / 3) * 11} width="8" height="9" rx="2.5" fill={c} stroke="#22405C" strokeWidth="1.5" />
      ))}
    </svg>
  );
}
