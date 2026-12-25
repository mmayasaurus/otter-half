// Shows its children once a rung of the ladder is open; until then a card with a date (never a countdown).
import { type ReactElement, type ReactNode } from 'react';
import { Card, EmptyState } from '@/core/ui';
import { dateLabel } from '@/core/copy';
import { useBond, useUnlock } from '../hooks';
import { t } from '../strings';
import type { UnlockId } from '../types';
import { unlockDef } from '../unlocks';

export function UnlockGate({ id, children, fallback }: { id: UnlockId; children: ReactNode; fallback?: ReactNode }): ReactElement {
  const { open, rule, opensOn } = useUnlock(id);
  const { introduced } = useBond();
  if (open) return <>{children}</>;
  if (fallback !== undefined) return <>{fallback}</>;
  const def = unlockDef(id);
  const date = dateLabel(new Date(opensOn ?? 0), 'long');
  return (
    <Card variant="outline">
      <EmptyState compact icon={def?.icon} title={def?.title} body={introduced ? t('gate.line', { level: rule.level, date }) : t('gate.line.early', { date })} />
    </Card>
  );
}
