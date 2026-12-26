// "Need a spark?" (spec 3.3), as a sheet and inline on an empty sky. Nothing is ever added without a tap.
import { useMemo, useState, type ReactElement } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Plus, RefreshCw } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { randomSeed } from '@/core/gamekit';
import { Button, Card, Sheet } from '@/core/ui';
import { normalizeName } from '@/kits/us-plan-kit';
import { CATEGORY } from '../content/categories';
import { SPARKS, type Spark } from '../content/sparks';
import { COPY } from '../copy';
import { useDreams } from '../hooks';
import { isLive } from '../logic/dreams';
import { dealMore, dealSparks, replaceSpark } from '../logic/sparks';

export function SparkRows({ onAdd, more }: { onAdd(s: Spark, from: Element): void; more?: boolean }): ReactElement {
  const { all } = useDreams();
  const taken = useMemo(() => new Set(all.filter(isLive).map((r) => normalizeName(r.data.title))), [all]);
  const [shown, setShown] = useState<Spark[]>(() => dealSparks(SPARKS, taken, { seed: randomSeed(), n: 3 }));
  const reduced = useReducedMotion();
  const add = (s: Spark, from: Element): void => {
    onAdd(s, from);
    setShown(replaceSpark(SPARKS, new Set([...taken, normalizeName(s.title)]), shown, s.id, randomSeed()));
  };
  return (
    <div className="flex flex-col gap-2" data-sparks>
      <AnimatePresence mode="popLayout" initial={false}>
        {shown.map((s) => (
          <motion.div key={s.id} layout={!reduced} initial={{ opacity: 0, y: reduced ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduced ? 0 : -26, transition: { duration: 0.16 } }}>
            <Card variant="flat" padded="sm" className="flex items-center gap-3">
              <span aria-hidden="true" className="text-2xl">{CATEGORY[s.cat].emoji}</span>
              <span className="min-w-0 flex-1 font-bold text-ink">{s.title}</span>
              <Button size="sm" variant="secondary" icon={Plus} aria-label={`Add ${s.title}`} onClick={(e) => add(s, e.currentTarget)}>Add</Button>
            </Card>
          </motion.div>
        ))}
      </AnimatePresence>
      {shown.length < 3 && <p className="px-1 py-2 text-center text-sm font-semibold text-ink-2">{COPY.spark.all}</p>}
      {more && shown.length === 3 && <Button variant="ghost" icon={RefreshCw} onClick={() => setShown(dealMore(SPARKS, taken, shown, randomSeed()))}>Three more</Button>}
    </div>
  );
}

export function SparkSheet({ open, onClose, onAdd }: { open: boolean; onClose(): void; onAdd(s: Spark, from: Element): void }): ReactElement {
  return (
    <Sheet open={open} onClose={onClose} title="Need a spark?" description="Take what you like. The rest floats on.">
      <SparkRows onAdd={onAdd} more />
    </Sheet>
  );
}
