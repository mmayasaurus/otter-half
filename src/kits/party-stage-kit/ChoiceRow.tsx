import type { JSX } from 'react';
import type { ChoiceRowProps } from './types';
export function ChoiceRow<T extends string>(p: ChoiceRowProps<T>): JSX.Element {
  return <div data-stage="ChoiceRow" data-n={Object.keys(p).length} />;
}
