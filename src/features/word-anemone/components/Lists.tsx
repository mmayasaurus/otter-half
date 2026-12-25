// The found words in their different clothes: the strip on the play screen, columns by finder, the deep shelf.
import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { Avatar, cx } from '@/core/ui';
import type { Member } from '@/core/sdk';
import { OwnerBadge } from '@/kits/word-play-kit';
import { copy } from '../data/copy';
import type { People } from '../hooks/usePeople';
import { longestFirst } from '../logic/day';
import type { FoundDoc } from '../types';

/** A flower with every petal open: marks a full bloom. */
export function BloomMark({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 20 20" width={size} height={size} role="img" aria-label={copy.bloomTag} className="flex-none text-accent">
      {[0, 60, 120, 180, 240, 300].map((a) => <ellipse key={a} cx="10" cy="4.4" rx="2.7" ry="3.9" transform={`rotate(${a} 10 10)`} fill="currentColor" opacity="0.75" />)}
      <circle cx="10" cy="10" r="3" fill="var(--oh-surface)" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

export function WordChip({ find, fresh, isNew, waiting, children }: { find: FoundDoc; fresh?: boolean; isNew?: boolean; waiting?: boolean; children?: ReactNode }) {
  return (
    <span className="wan-chip" data-fresh={fresh ? 'true' : undefined} data-waiting={waiting ? 'true' : undefined}>
      <OwnerBadge owner={find.by} size="xs" />
      <span>{find.w}</span>
      {find.bloom && <BloomMark size={14} />}
      {children}
      {isNew && <i className="wan-dot" role="img" aria-label="new" />}
    </span>
  );
}

export function FoundStrip({ finds, pending, fresh, isNew, onOpen }: {
  finds: readonly FoundDoc[];
  pending: ReadonlySet<string>;
  fresh: string | null;
  isNew: (f: FoundDoc) => boolean;
  onOpen: () => void;
}) {
  if (finds.length === 0) return <p className="wan-strip justify-center text-sm text-ink-3">{copy.emptyNet}</p>;
  const newest = [...finds].sort((a, b) => b.at - a.at).slice(0, 3);
  return (
    <button type="button" className="wan-strip" onClick={onOpen} data-testid="found-strip">
      <span className="flex-none font-bold text-ink tabular-nums">{copy.words(finds.length)}</span>
      <span className="wan-strip-chips">
        {newest.map((f) => <WordChip key={f.w} find={f} fresh={f.w === fresh} isNew={isNew(f)} waiting={pending.has(f.w)} />)}
      </span>
      <ChevronRight size={20} className="flex-none text-ink-3" aria-hidden="true" />
    </button>
  );
}

function FinderColumn({ member, finds, people, fresh, deal }: { member: Member; finds: readonly FoundDoc[]; people: People; fresh?: string | null; deal?: boolean }) {
  const own = finds.filter((f) => f.by === member.id && f.req).sort((a, b) => longestFirst(a.w, b.w));
  const all = finds.filter((f) => f.by === member.id).length;
  const points = own.reduce((sum, f) => sum + f.pts, 0);
  return (
    <section className="min-w-0" aria-label={member.name}>
      <header className="mb-1 flex items-center gap-2 border-b border-line pb-2">
        <Avatar member={member} size={32} decorative />
        <div className="min-w-0">
          <h3 className="truncate font-bold text-ink">{member.name}</h3>
          <p className="text-sm text-ink-2 tabular-nums">{copy.words(all)} · {copy.points(points)}</p>
        </div>
      </header>
      <ul>
        {own.map((f, i) => (
          <li key={f.w} className={cx('wan-found-row', deal && 'wan-deal')} style={deal ? { animationDelay: `${Math.min(i, 24) * 28}ms` } : undefined} data-fresh={f.w === fresh ? 'true' : undefined}>
            <span className="min-w-0 flex-1 wrap-anywhere">
              <span className="font-bold text-ink">{f.w}</span>
              {f.assist && <span className="block text-sm text-ink-3">{copy.budFrom(people.nameOf(f.assist))}</span>}
            </span>
            {f.bloom && <BloomMark />}
            <span className="text-sm text-ink-2 tabular-nums">{f.pts}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** My column left, my partner's right. Longest words first. */
export function FinderColumns({ finds, people, solo, fresh, deal }: { finds: readonly FoundDoc[]; people: People; solo?: boolean; fresh?: string | null; deal?: boolean }) {
  const members = [people.me, solo ? null : people.partner].filter((m) => m !== null);
  return (
    <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${members.length}, minmax(0, 1fr))` }}>
      {members.map((m) => <FinderColumn key={m.id} member={m} finds={finds} people={people} fresh={fresh} deal={deal} />)}
    </div>
  );
}

function PocketMark() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" className="flex-none text-accent">
      <path d="M8 1.6C10.6 5 12.6 7.4 12.6 10A4.6 4.6 0 0 1 3.4 10C3.4 7.4 5.4 5 8 1.6Z" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <path d="M6 10.2A2 2 0 0 0 8 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** Words that are not everyday ones: no points, only glory. */
export function DeepShelf({ finds, secret }: { finds: readonly FoundDoc[]; secret?: string | null }) {
  const deep = finds.filter((f) => !f.req);
  if (deep.length === 0) return null;
  return (
    <section>
      <h3 className="font-display text-lg text-ink">{copy.deepShelf(deep.length)}</h3>
      <p className="mb-2 text-sm text-ink-3">{copy.deepShelfNote}</p>
      <ul className="flex flex-wrap gap-1.5">
        {deep.map((f) => (
          <li key={f.w}>
            <WordChip find={f}>
              {f.deep && <PocketMark />}
              {f.raft && <span className="text-sm text-ink-3">{copy.ours}</span>}
              {f.w === secret && <span className="text-sm text-ink-3">{copy.secretTag}</span>}
            </WordChip>
          </li>
        ))}
      </ul>
    </section>
  );
}
