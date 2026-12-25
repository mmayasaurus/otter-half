import type { JSX } from 'react';
import type { StampTrayProps } from './types';
export function StampTray(p: StampTrayProps): JSX.Element {
  return <div data-stage="StampTray" data-n={Object.keys(p).length} />;
}
