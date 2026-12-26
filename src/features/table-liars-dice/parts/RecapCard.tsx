// What was under the cups. It stays until I shake, whatever has happened since.
import type { ReactElement, ReactNode, Ref } from 'react';
import { Die } from '@/kits/table-dice-kit';
import type { Seat, SeatInfo } from '@/kits/table-core-kit';
import { cx } from '@/core/ui';
import { FLOURISH, LOG, TEXT, some } from '../content';
import type { Reveal } from '../rules';
import { matching } from '../useReveal';
import { Speaker } from './BidBubble';
import { Cup } from './Cup';
import { Badge } from './Marks';

export const verdictOf = (r: Reveal): { line: string; flourish: string } => {
  const bid = r.bids[r.bids.length - 1]!;
  const kind = r.count === bid.q ? 'exact' : r.count > bid.q ? 'holds' : 'tall';
  const list = FLOURISH[kind];
  return { line: r.call === 'spot' ? LOG.spotted(r.count, bid.f, r.right) : r.right ? 'The bid was tall.' : 'The bid holds.', flourish: list[r.round % list.length]! };
};

const SIZE = 34;

export function RecapCard({ reveal, wilds, seats, me, out, heading, children }: {
  reveal: Reveal; wilds: boolean; seats: [SeatInfo, SeatInfo]; me: Seat; out: Seat | null; heading?: Ref<HTMLHeadingElement>; children?: ReactNode;
}): ReactElement {
  const bid = reveal.bids[reveal.bids.length - 1]!;
  const name = (seat: Seat): string | null => (seats[seat].isMe ? null : seats[seat].name);
  const hits = matching(reveal, wilds);
  const { line, flourish } = verdictOf(reveal);
  const other: Seat = me === 0 ? 1 : 0;
  return (
    <section className="ld-in flex w-full max-w-[24rem] flex-col items-center gap-2 rounded-card border border-line bg-surface px-4 py-3 text-center shadow-card" data-recap={reveal.round}>
      <div>
        <h2 ref={heading} tabIndex={-1} className="font-display text-xl leading-tight font-bold outline-none">
          {TEXT.put(name(bid.s))} {some(bid.q, bid.f)}. {TEXT.were(reveal.count)}
        </h2>
        <p className="mt-1 leading-tight" data-verdict><b>{line}</b> <span className="text-ink-2">{flourish}</span></p>
      </div>
      {[other, me].map((seat) => {
        const whose = seat === me ? TEXT.myCup : TEXT.theirCup(seats[seat].name);
        const dice = reveal.cups[seat];
        return (
          <div key={seat} className="flex w-full items-center gap-2 rounded-control bg-surface-2 px-2 py-1.5">
            <Speaker who={seats[seat]} size={38} mood={out === seat ? 'worried' : seat === reveal.loser ? 'calm' : 'happy'} />
            <div className="min-w-0 flex-1 text-left">
              <p className="truncate text-sm leading-tight font-semibold">{whose}</p>
              <div role="img" aria-label={TEXT.shownDice(whose, dice)} className="mt-1.5 flex gap-2" data-cup={seat === me ? 'mine' : 'theirs'}>
                {dice.map((die, i) => {
                  const hit = hits.find((h) => h.seat === seat && h.i === i);
                  return (
                    <span key={i} className={cx('relative', !hit && 'opacity-55')} aria-hidden="true">
                      <Die value={die} size={SIZE} glow={hit !== undefined} /><Badge mark={hit && (hit.wild ? 'wild' : 'match')} size={SIZE} />
                    </span>
                  );
                })}
              </div>
            </div>
            {out === seat && <Cup size={40} pose="tipped" />}
          </div>
        );
      })}
      <p className="text-sm leading-snug text-ink-2">
        {reveal.loser !== null && (out === null ? TEXT.drops : TEXT.dropsLast)(name(reveal.loser))}
        {reveal.gainer !== null && LOG.gain(name(reveal.gainer) ?? TEXT.you, reveal.cups[reveal.gainer].length + 1)}
      </p>
      {children}
    </section>
  );
}
