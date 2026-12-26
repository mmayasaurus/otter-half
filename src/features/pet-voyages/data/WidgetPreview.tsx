// Dev builds only: the home card at the width it gets there. A new Raft's Home shows too few cards to look at it.
import type { ReactNode } from 'react';
import { Screen } from '@/core/ui';
import Widget from '../Widget';

export function WidgetPreview(): ReactNode {
  return (
    <Screen tone="cove" title="Home card">
      <div className="w-[290px] rounded-card border border-line bg-surface p-4" data-testid="widget-frame"><Widget /></div>
    </Screen>
  );
}
