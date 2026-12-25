import type { JSX } from 'react';
import type { PassThePhoneProps } from './types';
export function PassThePhone(p: PassThePhoneProps): JSX.Element {
  return <div data-stage="PassThePhone" data-n={Object.keys(p).length} />;
}
