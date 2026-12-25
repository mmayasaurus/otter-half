import type { JSX } from 'react';
import type { SummaryCardProps } from './types';
export function SummaryCard(p: SummaryCardProps): JSX.Element {
  return <div data-stage="SummaryCard" data-n={Object.keys(p).length} />;
}
