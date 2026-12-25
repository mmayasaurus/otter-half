import type { JSX } from 'react';
import type { FilterChipsProps } from './types';
export function FilterChips<T extends string>(p: FilterChipsProps<T>): JSX.Element {
  return <div data-stage="FilterChips" data-n={Object.keys(p).length} />;
}
