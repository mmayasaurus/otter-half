// The frame around every screen: who is in the party, the signal line, and the three-way footer of the root screens.
import type { ReactNode } from 'react';
import { CloudOff } from 'lucide-react';
import { link, useNav } from '@/core/nav';
import { SegmentedControl } from '@/core/ui';
import { rpgLinks } from '@/kits/rpg-save';
import { RpgScreen } from '@/kits/rpg-ui';
import { COPY } from '../copy';
import { useGear } from '../gear-context';

export type Tab = '/' | '/bench' | '/stores';

export function Frame({ title, subtitle, tab, back, actions, footer, children }: {
  title: string; subtitle?: string;
  /** A root screen: shows the footer and leads back to the hub. */
  tab?: Tab;
  /** A path inside this module for the screens below; leaves the history to the phone when omitted. */
  back?: string;
  actions?: ReactNode; footer?: ReactNode; children: ReactNode;
}) {
  const nav = useNav();
  const { online, mine, theirs } = useGear();
  const heroes = [mine, theirs].filter((b) => b !== null).map(({ hero }) => ({ memberId: hero.memberId, name: hero.name, look: hero.look }));
  return (
    <RpgScreen
      title={title} subtitle={subtitle} party={{ meId: mine.hero.memberId, heroes }} actions={actions}
      back={tab ? rpgLinks.hub() : back === undefined ? undefined : link('rpg-gear', back)}
      banner={online ? undefined : (
        <p role="status" className="flex items-center gap-2.5 bg-warn-soft px-4 py-2 text-sm leading-snug font-semibold text-ink">
          <CloudOff size={18} aria-hidden="true" className="flex-none" />{COPY.offline}
        </p>
      )}
      footer={footer ?? (tab && (
        <SegmentedControl
          label={COPY.tabs} value={tab} onChange={(to) => nav.go(to, { replace: true })}
          options={[{ value: '/', label: COPY.tabBag }, { value: '/bench', label: COPY.tabBench }, { value: '/stores', label: COPY.tabStores }]}
        />
      ))}
    >
      {children}
    </RpgScreen>
  );
}
