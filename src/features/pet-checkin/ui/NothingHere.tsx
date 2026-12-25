// The neutral state (spec 3.4): what a withdrawn share, a mistyped link and an empty page all look like.
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen } from '@/core/ui';

export const NOTHING_TITLE = 'Nothing here right now';
export const NOTHING_BODY = 'Shared Fluff-Ups appear on this page when there are any.';

export function NothingHere({ title = 'Fluff-Up' }: { title?: string }): ReactNode {
  const nav = useNav();
  const home = (): void => nav.go('/', { replace: true });
  return (
    <Screen title={title} back={home}>
      <EmptyState icon="🌊" title={NOTHING_TITLE} body={NOTHING_BODY} action={<Button variant="secondary" onClick={home}>Back</Button>} />
    </Screen>
  );
}
