// The three rooms share one frame. The Stash tab never carries a badge, a dot or a count.
import type { ReactElement, ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { Screen, Tabs } from '@/core/ui';
import { routes } from '../refs';

const TABS = [{ value: 'someday', label: 'Someday' }, { value: 'lists', label: 'Wishlists' }, { value: 'stash', label: 'Stash' }] as const;
type Tab = (typeof TABS)[number]['value'];
const PATH: Record<Tab, string> = { someday: routes.home, lists: routes.mine, stash: routes.stash };

export function TabScreen({ tab, actions, footer, padded, children }: { tab: Tab; actions?: ReactNode; footer?: ReactNode; padded?: boolean; children: ReactNode }): ReactElement {
  const { go, home } = useNav();
  return (
    <Screen title="Wishes" back={home} actions={actions} footer={footer} padded={padded} headerExtra={<Tabs label="Rooms" fit tabs={TABS} value={tab} onChange={(t) => t !== tab && go(PATH[t], { replace: true })} />}>
      {children}
    </Screen>
  );
}
