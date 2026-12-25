// Bits every view of the purse uses.
import { type ReactElement } from 'react';
import { Card, toast } from '@/core/ui';
import { LABEL } from '@/core/copy';
import { useConnection } from '@/core/sdk';
import { t } from '../../strings';

/** Shown while there is no connection: earning still works, spending waits. */
export function AtSea(): ReactElement | null {
  const { online } = useConnection();
  if (online) return null;
  return <Card variant="inset" padded="sm"><p className="flex gap-2 text-sm text-ink-2" role="status"><span aria-hidden="true">🌊</span>{t('purse.offline')}</p></Card>;
}

/** The plain reason a purchase did not happen. */
export function spendProblem(reason: 'insufficient' | 'ask-first-pending' | 'offline', again?: () => void): void {
  if (reason === 'offline') toast(t('error.offline.toast'), again ? { action: { label: LABEL.tryAgain, onClick: again } } : {});
  else toast(t('error.short.toast'), { tone: 'shell' });
}
