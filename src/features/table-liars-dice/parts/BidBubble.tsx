// What was said last, in big words, next to whoever said it.
import type { ReactElement, ReactNode } from 'react';
import type { SeatInfo } from '@/kits/table-core-kit';
import { TideMark } from '@/kits/table-shell-kit';
import { DEFAULT_OTTER_LOOK, OtterAvatar, cx } from '@/core/ui';
import { TEXT, some } from '../content';
import type { Bid } from '../rules';
import { Peek } from './Peek';

type Mood = 'calm' | 'happy' | 'excited' | 'worried';

export function Speaker({ who, size = 48, mood = 'calm' }: { who: SeatInfo; size?: number; mood?: Mood }): ReactElement {
  return who.who === 'tide' ? <TideMark size={size - 4} /> : <OtterAvatar look={who.otter ?? DEFAULT_OTTER_LOOK} size={size} mood={mood} />;
}

export function BidBubble({ bids, seats, mood, line, quiet, empty }: {
  bids: readonly Bid[]; seats: [SeatInfo, SeatInfo]; mood?: Mood;
  /** The small second line: a prompt, or what the Tide would do. */
  line?: ReactNode;
  /** Nothing to show yet, for a reason of its own. */
  quiet?: string;
  empty: string;
}): ReactElement {
  const bid = quiet === undefined ? bids[bids.length - 1] : undefined;
  if (!bid) {
    return (
      <div className="flex min-h-16 flex-col items-center justify-center text-center" data-bubble="none">
        <p className="font-display text-lg leading-tight text-ink-2">{quiet ?? TEXT.nothingSaid}</p>
        {quiet === undefined && (line ?? empty) && <p className="text-sm text-ink-2">{line ?? empty}</p>}
      </div>
    );
  }
  const who = seats[bid.s];
  const words = some(bid.q, bid.f);
  return (
    <div className={cx('flex min-h-16 items-center justify-center gap-2', who.isMe && 'flex-row-reverse')} data-bubble={who.isMe ? 'me' : 'them'}>
      <Speaker who={who} mood={mood} />
      <div key={`${bids.length}${words}`} className={cx('relative z-20 min-w-0', who.who !== 'tide' && 'ld-pop')} data-side={who.isMe ? 'me' : 'them'}>
        <Peek
          label={`${TEXT.says(who.isMe ? null : who.name)} ${words}. ${TEXT.showBids}`} title={TEXT.soFar} side={who.isMe ? 'right' : 'left'}
          className={cx('block min-h-14 rounded-card border-2 border-line bg-surface px-4 py-1.5 text-left shadow-card', who.who === 'tide' && 'ld-water')}
          trigger={
            <>
              <span className="block leading-tight">
                <span className="text-sm text-ink-2">{TEXT.says(who.isMe ? null : who.name)} </span>
                <span className="font-display text-2xl leading-none font-bold whitespace-nowrap">{words}</span>
              </span>
              {line && <span className="mt-0.5 block text-sm leading-tight text-ink-2">{line}</span>}
            </>
          }
        >
          <ol className="max-h-40 overflow-y-auto text-sm">
            {bids.map((b, i) => (
              <li key={i} className={cx('flex justify-between gap-6 py-0.5', i === bids.length - 1 && 'font-bold')}>
                <span className="truncate text-ink-2">{seats[b.s].isMe ? TEXT.you : seats[b.s].name}</span><span className="whitespace-nowrap">{some(b.q, b.f)}</span>
              </li>
            ))}
          </ol>
        </Peek>
      </div>
    </div>
  );
}
