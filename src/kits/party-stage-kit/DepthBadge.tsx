import type { JSX } from 'react';
import type { DepthBadgeProps } from './types';
export function DepthBadge(p: DepthBadgeProps): JSX.Element {
  return <div data-stage="DepthBadge" data-n={Object.keys(p).length} />;
}
