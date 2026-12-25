// My private shelves: stars, and things to come back to (spec 3.8).
import { useRef, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { Check, StarOff } from 'lucide-react';
import { haptics } from '@/core/fx';
import { useNav } from '@/core/nav';
import { blobs } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { EmptyState, IconButton, Screen, SegmentedControl, Skeleton, formatDay, toast } from '@/core/ui';
import type { Mark } from '../model';
import { t } from '../content/copy';
import { dropMark, restoreMark, useMarks } from '../data/marks';

const SWIPE_AWAY_PX = -96;
let shelf: Mark['tag'] = 'star';

export function Saved({ me, partner }: { me: Member; partner: Member | null }): ReactElement {
  const nav = useNav();
  const { list, loading } = useMarks();
  const [tag, setTag] = useState(shelf);
  const swiped = useRef(false);
  const rows = list.filter((m) => m.tag === tag).sort((a, b) => b.markedAt - a.markedAt);
  const remove = (mark: Mark): void => {
    haptics.light();
    dropMark(mark.tag, mark.id);
    toast(mark.tag === 'star' ? 'Unstarred' : 'Done', { action: { label: 'Undo', onClick: () => restoreMark(mark) } });
  };
  return (
    <Screen
      title="Saved" subtitle="Only you can see these"
      headerExtra={(
        <div className="px-4 pb-3">
          <SegmentedControl
            label="Which list" value={tag} options={[{ value: 'star', label: 'Starred' }, { value: 'later', label: 'For later' }]}
            onChange={(v) => {
              shelf = v;
              setTag(v);
            }}
          />
        </div>
      )}
    >
      {loading && list.length === 0 ? <Skeleton variant="text" lines={4} /> : null}
      {!loading && rows.length === 0 ? <EmptyState icon={tag === 'star' ? '⭐' : '🔖'} title={tag === 'star' ? 'No stars yet' : 'Nothing parked'} body={t(tag === 'star' ? 'saved.starEmpty' : 'saved.laterEmpty')} /> : null}
      <ul className="-mx-4 flex flex-col overflow-x-hidden px-4">
        {rows.map((mark) => {
          const author = mark.by === me.id ? me : partner;
          return (
            <motion.li
              key={`${mark.tag}.${mark.id}`} drag="x" dragDirectionLock dragConstraints={{ left: 0, right: 0 }} dragElastic={{ left: 0.7, right: 0 }} className="flex items-center gap-1 border-b border-line bg-bg"
              onDragStart={() => {
                swiped.current = true;
              }}
              onDragEnd={(_, info) => {
                if (info.offset.x < SWIPE_AWAY_PX) remove(mark);
                setTimeout(() => {
                  swiped.current = false;
                }, 50);
              }}
            >
              <button type="button" className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2 text-left" onClick={() => !swiped.current && nav.go(`/m/${mark.m}/${mark.id}`)}>
                {mark.thumb ? <img src={blobs.url(mark.thumb)} alt="" draggable={false} className="size-12 shrink-0 rounded-xl object-cover" /> : null}
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-ink-2">
                    <span aria-hidden="true" className="size-2.5 shrink-0 rounded-pill" style={{ background: author?.color }} />
                    {mark.by === me.id ? 'You' : author?.name ?? 'Your partner'} · {formatDay(mark.at)}
                  </span>
                  <span className="line-clamp-2 text-[0.9375rem] leading-snug text-ink [overflow-wrap:anywhere]">{mark.snippet}</span>
                </span>
              </button>
              <IconButton label={mark.tag === 'star' ? `Unstar: ${mark.snippet}` : `Done: ${mark.snippet}`} icon={mark.tag === 'star' ? StarOff : Check} onClick={() => remove(mark)} />
            </motion.li>
          );
        })}
      </ul>
    </Screen>
  );
}
