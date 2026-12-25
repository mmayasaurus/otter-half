import type { JSX } from 'react';
import type { ReadAloudBookProps } from './types';
export function ReadAloudBook(p: ReadAloudBookProps): JSX.Element {
  return <div data-stage="ReadAloudBook" data-n={Object.keys(p).length} />;
}
