// The creator's public face: a small wrapper that loads the real panel when it is first shown.
import { Suspense, lazy } from 'react';
import type { ReactNode } from 'react';
import { Skeleton } from '@/core/ui';
import type { OtterCreatorProps } from './types';

const CreatorPanel = lazy(() => import('./CreatorPanel'));

/** Name, pronouns, coat, features and leaning for one otter. Controlled: it never saves. */
export function OtterCreator(props: OtterCreatorProps): ReactNode {
  return <Suspense fallback={<Skeleton height={props.compact ? 160 : 260} />}><CreatorPanel {...props} /></Suspense>;
}
