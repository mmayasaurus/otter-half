import type { JSX } from 'react';
import type { PromptCardProps } from './types';
export function PromptCard(p: PromptCardProps): JSX.Element {
  return <div data-stage="PromptCard" data-n={Object.keys(p).length} />;
}
