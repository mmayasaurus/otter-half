import type { JSX } from 'react';
import type { RopewalkSceneProps } from './types';

export function RopewalkScene(p: RopewalkSceneProps): JSX.Element {
  return <svg className={p.className} role="img" aria-label={p.title} />;
}
