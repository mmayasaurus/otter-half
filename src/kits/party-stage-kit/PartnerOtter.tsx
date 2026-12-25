import type { JSX } from 'react';
import type { PartnerOtterProps } from './types';
export function PartnerOtter(p: PartnerOtterProps): JSX.Element {
  return <div data-stage="PartnerOtter" data-n={Object.keys(p).length} />;
}
