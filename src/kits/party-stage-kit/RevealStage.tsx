import type { JSX } from 'react';
import type { RevealStageProps } from './types';
export function RevealStage(p: RevealStageProps): JSX.Element {
  return <div data-stage="RevealStage" data-n={Object.keys(p).length} />;
}
