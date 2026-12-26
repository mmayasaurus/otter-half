import { Suspense, lazy } from 'react';
import type { ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { TableGameScreen } from '@/kits/table-shell-kit';
import { def } from './def';

/** /f/table-yacht/dev/<scene>: the table in a fixed state, for screenshots. Not part of a build. */
const Dev = import.meta.env.DEV ? lazy(() => import('./dev')) : null;

export default function YachtDice(): ReactElement {
  const { path } = useNav();
  if (Dev && path.startsWith('/dev/')) return <Suspense fallback={null}><Dev scene={path.slice(5)} /></Suspense>;
  return <TableGameScreen def={def} />;
}
