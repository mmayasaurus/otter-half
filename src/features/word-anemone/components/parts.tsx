// Small shared pieces of the screens: dates, blocked states, the waiting frame.
import type { ReactNode } from 'react';
import { Button, Card, EmptyState, Screen, Skeleton } from '@/core/ui';
import { copy } from '../data/copy';
import type { DayKey } from '../types';

const noon = (dayKey: DayKey): Date => {
  const [y, m, d] = dayKey.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};
export const longDate = (dayKey: DayKey): string =>
  noon(dayKey).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
export const shortDate = (dayKey: DayKey): string =>
  noon(dayKey).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

export function RingFrame({ title = copy.title, subtitle, children }: { title?: string; subtitle?: ReactNode; children: ReactNode }) {
  return <Screen title={title} subtitle={subtitle}><div className="wan-play">{children}</div></Screen>;
}

/** The shape of a play screen while its ring is on the way. */
export function RingSkeleton() {
  return (
    <div className="flex flex-col items-center gap-4" aria-busy="true" aria-label="Loading">
      <Card padded="sm" className="w-full"><Skeleton height={28} width="45%" /><Skeleton height={18} className="mt-3" /></Card>
      <Skeleton height={48} />
      <Skeleton variant="circle" width={270} height={270} className="mt-6" />
    </div>
  );
}

export function DictionaryTrouble({ retry }: { retry: () => void }) {
  return <EmptyState icon="📖" title={copy.dictError} body={copy.dictErrorBody} action={<Button onClick={retry}>{copy.tryAgain}</Button>} />;
}
