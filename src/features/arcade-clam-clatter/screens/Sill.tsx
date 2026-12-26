// The Windowsill: what has washed up for the two of you, and every wall you have held.
import { useState } from 'react';
import { motion } from 'motion/react';
import { useNav } from '@/core/nav';
import { usePartner } from '@/core/sdk';
import { Button, Card, EmptyState, Screen, Sheet, Skeleton, cx } from '@/core/ui';
import { useCalmEffects } from '@/kits/arcade-board-kit';
import { copy, type Find } from '../content';
import { useSill, useWallLog } from '../data/store';

const MOST_WALLS = 30;

export function Sill() {
  const nav = useNav();
  const calm = useCalmEffects();
  const partner = usePartner();
  const { finds, order, loading } = useSill();
  const { walls, loading: loadingWalls } = useWallLog();
  const [open, setOpen] = useState<Find | null>(null);
  // The sheet keeps its words while it slides away.
  const [last, setLast] = useState<Find | null>(null);
  const look = (find: Find): void => {
    setLast(find);
    setOpen(find);
  };
  return (
    <Screen title={copy.sill.title} back={() => nav.back()} tone="play">
      <div className="flex flex-col gap-5 pt-3" data-testid="cc-sill">
        {loading && finds.length === 0 ? <Skeleton variant="card" height={360} /> : (
          <Card>
            <p className="mb-3 text-center font-bold nums" data-testid="cc-sill-count">{copy.sill.count(finds.length)}</p>
            <ul className="grid grid-cols-4 gap-x-2 gap-y-3">
              {order.map((find, i) => (
                <li key={find.id} className="min-w-0">
                  {i < finds.length ? (
                    <motion.button
                      type="button" onClick={() => look(find)} whileTap={calm ? undefined : { scale: 0.94 }} data-testid="cc-find"
                      className="flex w-full flex-col items-center gap-1 rounded-control text-center"
                    >
                      <span aria-hidden="true" className="flex aspect-square w-full items-center justify-center rounded-control border-b-4 border-line-strong bg-tone-soft text-3xl">{find.emoji}</span>
                      <span className="text-xs font-bold leading-tight text-balance">{find.name}</span>
                    </motion.button>
                  ) : (
                    <span role="img" aria-label={copy.sill.unknown} className="flex aspect-square w-full items-center justify-center">
                      <span className="size-9 rounded-full border-2 border-dashed border-line-strong" />
                    </span>
                  )}
                </li>
              ))}
            </ul>
            {finds.length === 0 && (
              <p className="mt-4 text-center text-sm text-ink-2 text-balance">
                <span className="block font-bold text-ink">{copy.sill.emptyTitle}</span>{partner ? copy.sill.emptyBody : copy.sill.noPartner}
              </p>
            )}
          </Card>
        )}
        <section>
          <h2 className="mb-2 font-display text-xl">{copy.sill.walls}</h2>
          {walls.length === 0
            ? (loadingWalls ? <Skeleton variant="card" height={96} /> : <EmptyState icon="🐚" title={copy.sill.noWalls} />)
            : (
              <Card variant="outline" padded={false}>
                <ul data-testid="cc-walls">
                  {walls.slice(0, MOST_WALLS).map((wall, i) => (
                    <li key={wall.wallNo} className={cx('flex items-baseline justify-between gap-3 px-4 py-3 nums', i > 0 && 'border-t border-line')}>
                      <span className="flex-none font-bold">{copy.sill.wall(wall.wallNo)}</span>
                      <span className="text-right text-sm text-ink-2">{copy.sill.wallFacts(wall.rows, wall.bestClatter)}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
        </section>
      </div>
      <Sheet open={open !== null} onClose={() => setOpen(null)} tone="play" title={last?.name ?? ''} footer={<Button block onClick={() => setOpen(null)}>{copy.sill.close}</Button>}>
        <div className="flex flex-col items-center gap-3 pb-2 text-center">
          <span aria-hidden="true" className="text-7xl">{last?.emoji}</span>
          <p className="text-lg text-balance">{last?.line}</p>
        </div>
      </Sheet>
    </Screen>
  );
}
