// One glad line about the two of you, a different one each day (spec 3.8, 4.9).
import { Ellipsis } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, type ReactElement } from 'react';
import { useReducedMotion } from '@/core/fx';
import { db, now, useCollection, useSpace } from '@/core/sdk';
import { Menu, toast } from '@/core/ui';
import { useUs } from '@/kits/us-common-kit';
import { COPY } from '../content/copy';
import { FACTS } from '../content/facts';
import { bothNames, pickFact } from '../facts';
import type { NumberValues } from '../numbers';
import { useLoaded } from '../platform';

const T = COPY.facts;
/** Facts put away, by template id. Shared, and nobody is named: it is gone for you both. */
const COLL = 'us-almanac.facts';
const LOADED = [COLL];

const complain = (error: unknown): void => console.error('us-almanac: could not change a fun fact', error);
const bringBack = (id: string): void => void db.del(COLL, id).catch(complain);

/** How many are put away, and a way to have them all again. */
export function useHiddenFacts(): { count: number; restore(): void } {
  const { docs } = useCollection(COLL);
  return { count: docs.length, restore: () => docs.forEach((d) => bringBack(d.id)) };
}

export function FunFact({ values }: { values: NumberValues }): ReactElement | null {
  const { profile, today } = useUs();
  const space = useSpace();
  const reduced = useReducedMotion();
  const loaded = useLoaded(LOADED);
  const { docs } = useCollection(COLL);
  const fact = useMemo(
    () => pickFact(FACTS, { values, since: profile.togetherSince, today, names: bothNames(space.members) }, new Set(docs.map((d) => d.id)), space.id),
    [values, profile.togetherSince, today, space, docs],
  );
  if (!loaded || !fact) return null;

  const dismiss = (): void => {
    db.set(COLL, fact.id, { v: 1, at: now() }).catch(complain);
    toast(T.gone, { key: 'us-almanac.fact', action: { label: COPY.dates.undo, onClick: () => bringBack(fact.id) } });
  };
  return (
    <div className="flex items-center gap-2 rounded-card bg-surface-2 py-1.5 pl-4 pr-1" data-testid="fun-fact">
      <span aria-hidden="true" className="text-lg leading-none text-tone">✦</span>
      <div className="min-w-0 flex-1 py-1.5" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={fact.id}
            className="text-pretty leading-snug text-ink"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.18 }}
          >
            {fact.text}
          </motion.p>
        </AnimatePresence>
      </div>
      <Menu label={T.options} icon={Ellipsis} items={[{ label: T.dismiss, onSelect: dismiss }]} />
    </div>
  );
}
