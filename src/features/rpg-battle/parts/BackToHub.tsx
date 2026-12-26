import type { JSX } from 'react';
import { useNav } from '@/core/nav';
import { Button, EmptyState } from '@/core/ui';
import { rpgLinks } from '@/kits/rpg-save';
import { say, T } from '../strings';

export function BackToHub({ title = say(T.none), body = say(T.noneBody) }: { title?: string; body?: string }): JSX.Element {
  const nav = useNav();
  const hub = (): void => {
    const to = rpgLinks.parse(rpgLinks.hub());
    if (to) nav.open(to.moduleId, to.rest, { replace: true });
  };
  return <EmptyState icon="🪢" title={title} body={body} action={<Button onClick={hub}>{say(T.toHub)}</Button>} />;
}
