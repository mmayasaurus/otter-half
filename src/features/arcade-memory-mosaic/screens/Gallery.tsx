import { useNav } from '@/core/nav';
import { Card, EmptyState, Screen, formatDay } from '@/core/ui';
import { pieces } from '../content';
import { countOf, titleOf, usePuzzles, useSeats } from '../data';
import { Picture } from '../ui/Picture';

export function Gallery() {
  const nav = useNav();
  const seats = useSeats();
  const { done, loading } = usePuzzles();
  return (
    <Screen title="Mosaic gallery">
      {!loading && done.length === 0 && <EmptyState icon="🖼️" title="Nothing hung yet" body="Finished mosaics hang here with the day you finished them." />}
      <div className="grid grid-cols-2 gap-3 pt-3">
        {done.map((p) => (
          <Card key={p.id} padded={false} onClick={() => nav.go(`/gallery/${p.id}`)} data-testid="gallery-card">
            <span className="block text-left">
              <span className="relative block aspect-4/5">
                <Picture picture={p.data.source} crop={p.data.crop} cover alt="" />
                {p.data.gift && <span className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-pill bg-surface" title="A surprise"><span aria-hidden="true">🎁</span><span className="sr-only">A surprise</span></span>}
              </span>
              <span className="block px-3 py-2">
                <span className="block break-words font-bold leading-tight">{titleOf(p, seats)}</span>
                <span className="block text-sm text-ink-2">{formatDay(p.data.doneAt ?? p.updatedAt)} · {pieces(countOf(p.data))}</span>
              </span>
            </span>
          </Card>
        ))}
      </div>
    </Screen>
  );
}
