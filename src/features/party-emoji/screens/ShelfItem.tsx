// /g/:month/:id: one glyph from the shelf, with its guesses, stamp and hearts.
import { useEffect, useMemo, useState } from 'react';
import { useNav } from '@/core/nav';
import { useConnection } from '@/core/sdk';
import { Menu, Screen, confirmDialog, toast } from '@/core/ui';
import { useResting } from '../hooks/useResting';
import { removeGlyph, useMonths } from '../store/shelf';
import { DriftedAway, GlyphSkeleton } from '../ui/Page';
import { ResultCard } from '../ui/ResultCard';
import { RESTING_LINE } from './GlyphScreen';

export function ShelfItem({ month, id }: { month: string; id: string }) {
  const nav = useNav();
  const valid = /^\d{4}-\d{2}$/.test(month);
  const { rows, loading } = useMonths(useMemo(() => (valid ? [month] : []), [valid, month]));
  const { online, syncing } = useConnection();
  const row = rows.find((r) => r.id === id);
  const { resting, loading: checking } = useResting([row?.card]);
  const busy = loading || (online && syncing);
  const [looked, setLooked] = useState(false);
  useEffect(() => { if (!busy) setLooked(true); }, [busy]);
  const remove = async (): Promise<void> => {
    if (!row || !(await confirmDialog({ title: 'Remove this glyph for both of you?', body: 'The run and the points stay as they are.', confirmLabel: 'Remove it', danger: true }))) return;
    try {
      await removeGlyph(row);
      nav.go('/shelf', { replace: true });
    } catch {
      toast('It is still here. Give it another go.', { tone: 'warn' });
    }
  };
  return (
    <Screen title="From the shelf" actions={row && <Menu label="More" items={[{ label: 'Remove from shelf', danger: true, onSelect: () => void remove() }]} />}>
      {row && !checking ? (row.card && resting.has(row.card) ? <DriftedAway title={RESTING_LINE} /> : <ResultCard key={row.id} row={row} />)
        : !row && looked ? <DriftedAway /> : <GlyphSkeleton />}
    </Screen>
  );
}
