import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Avatar, Badge, Button, Card, EmptyState, ListRow, Menu, ProgressBar, Section, Sheet } from '@/core/ui';
import { ArcadeLobby } from '@/kits/arcade-kit';
import type { ModeCard } from '@/kits/arcade-kit';
import { COMFORT_LINES, HOW_TO, MAX_ACTIVE, pieces } from '../content';
import { countOf, isHidden, titleOf, useDraft, useProgress, usePuzzles, useSeats } from '../data';
import type { Puzzle, Seats } from '../data';
import { usePartnerAt } from '../live';
import { useSettle } from '../settle';
import { FEATURE } from '../types';
import { Hero } from '../ui/Hero';
import { Parcel } from '../ui/Parcel';
import { Picture } from '../ui/Picture';
import { askToRemove } from '../ui/remove';

function TableRow({ puzzle, seats, onOpen }: { puzzle: Puzzle; seats: Seats; onOpen: () => void }) {
  const board = useProgress(puzzle);
  const { here } = usePartnerAt(puzzle.id);
  // Finished while the server was out of reach: this is where it gets hung.
  useSettle({ puzzle, board, seats, partnerHere: here });
  const { data } = puzzle;
  const n = countOf(data);
  const hidden = isHidden(data, seats.mySeat);
  const title = titleOf(puzzle, seats);
  return (
    <div className="flex items-center border-t border-line first:border-t-0" data-testid="mosaic-row" data-puzzle={puzzle.id}>
      <ListRow
        className="min-w-0 flex-1" clamp={false} chevron={false} onClick={onOpen}
        leading={(
          <span className="block size-14 overflow-hidden rounded-control">
            {hidden && data.gift ? <Parcel wrap={data.gift.wrap} /> : <Picture picture={data.source} crop={data.crop} cover alt="" />}
          </span>
        )}
        title={(
          <span className="flex flex-wrap items-center gap-x-2">
            <span className="min-w-0 break-words">{title}</span>
            {data.gift && data.gift.to === seats.mySeat && !data.gift.openedAt && <Badge tone="accent" variant="solid">For you</Badge>}
          </span>
        )}
        subtitle={(
          <span className="mt-1 block">
            <ProgressBar value={board.joined} max={n} size="sm" label={`${title}: pieces joined`} showValue={`${board.joined} of ${n}`} />
            <span className="mt-1.5 flex items-center gap-3 font-bold tabular-nums">
              <span className="flex items-center gap-1.5"><Avatar member={seats.me} size={24} />{board.tally[seats.mySeat]}</span>
              {seats.partner && (
                <span className="flex items-center gap-1.5">
                  <Avatar member={seats.partner} size={24} presence={here ? 'online' : undefined} />{board.tally[seats.theirSeat]}
                </span>
              )}
              {here && <span className="min-w-0 truncate font-normal">{seats.partner?.name} is here</span>}
            </span>
          </span>
        )}
      />
      <Menu label={`More for ${title}`} items={[{ label: 'Remove from the table', icon: Trash2, danger: true, onSelect: () => void askToRemove(puzzle, seats) }]} />
    </div>
  );
}

export function Lobby() {
  const nav = useNav();
  const seats = useSeats();
  const { active, done, loading } = usePuzzles();
  const draft = useDraft(seats.mySeat).data;
  const [full, setFull] = useState(false);
  const tableFull = active.length >= MAX_ACTIVE;
  const start = (path: string): void => (tableFull ? setFull(true) : nav.go(path));
  const modes: ModeCard[] = [
    {
      id: 'new', title: 'Start a mosaic', blurb: "Pick a picture. We'll cut it up and tip it out.", model: 'async-coop', needsPartner: false,
      badge: tableFull ? "Table's full" : undefined, onSelect: () => start('/new'),
    },
    {
      id: 'gift', title: 'Wrap a surprise', blurb: "A picture they haven't seen, and a note for the last piece.", model: 'async-coop',
      badge: draft ? 'Draft saved' : undefined, onSelect: () => start('/new?gift=1'),
    },
  ];
  const rows = (
    <Card padded={false}>
      {active.map((p) => <TableRow key={p.id} puzzle={p} seats={seats} onOpen={() => nav.go(`/p/${p.id}`)} />)}
    </Card>
  );
  const nothing = !loading && active.length + done.length === 0;
  return (
    <>
      <ArcadeLobby
        gameId={FEATURE} modes={modes} howTo={HOW_TO}
        describeComfort={(level) => [...COMFORT_LINES[level], 'This is yours alone. Your partner picks their own, and both work on the same board.']}
        hero={<Hero seats={seats} />}
        extras={nothing ? (
          <EmptyState
            icon="🧩" title="Nothing on the table yet" body="Cut your first mosaic from a photo, or try a Cove scene."
            action={<Button onClick={() => nav.go('/new')}>Start a mosaic</Button>}
          />
        ) : (
          <>
            <Section title="On the table">
              {active.length ? rows : <p className="text-ink-2">Nothing out right now. There's room for {MAX_ACTIVE}.</p>}
            </Section>
            <Section title="Gallery" action={done.length > 0 && <Button size="sm" variant="ghost" onClick={() => nav.go('/gallery')}>See all {done.length}</Button>}>
              {done.length === 0 ? <p className="text-ink-2">Finished mosaics hang here.</p> : (
                <div className="grid grid-cols-3 gap-3">
                  {done.slice(0, 3).map((p) => (
                    <Card key={p.id} padded={false} onClick={() => nav.go(`/gallery/${p.id}`)} aria-label={`${titleOf(p, seats)}, ${pieces(countOf(p.data))}`}>
                      <span className="block aspect-4/5"><Picture picture={p.data.source} crop={p.data.crop} cover alt="" /></span>
                    </Card>
                  ))}
                </div>
              )}
            </Section>
          </>
        )}
      />
      <Sheet open={full && tableFull} onClose={() => setFull(false)} title="The table's full" description="Finish one or take one off first." tone="play">
        {rows}
      </Sheet>
    </>
  );
}
