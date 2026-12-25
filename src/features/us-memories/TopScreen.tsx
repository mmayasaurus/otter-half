// The frame the top-level screens share: tabs, the overflow menu and its settings (spec section 3, section 9).
import { useState, type ReactElement, type ReactNode, type Ref, type UIEvent } from 'react';
import { FolderDown, SlidersHorizontal } from 'lucide-react';
import { home, useNav } from './nav';
import { Menu, Screen, Sheet, Switch, Tabs } from '@/core/ui';
import { useDriftwood } from './hooks';

const TABS = [{ value: '/', label: 'Timeline', icon: '🌊' }, { value: '/vault', label: 'Laugh Vault', icon: '😂' }];

export function TopScreen({ tab, subtitle, footer, children, bodyRef, onBodyScroll }: {
  tab: '/' | '/vault'; subtitle: string; footer?: ReactNode; children: ReactNode; bodyRef?: Ref<HTMLDivElement>; onBodyScroll?(e: UIEvent<HTMLDivElement>): void;
}): ReactElement {
  const nav = useNav();
  const { switches, tucked } = useDriftwood();
  const [settings, setSettings] = useState(false);
  return (
    <Screen
      title="Driftwood" subtitle={subtitle} back={home} padded={false} footer={footer} bodyRef={bodyRef} onBodyScroll={onBodyScroll}
      headerExtra={<Tabs label="Driftwood" tabs={TABS} value={tab} fit onChange={(to) => nav.go(String(to), { replace: true })} />}
      actions={(
        <Menu
          label="Driftwood menu"
          items={[
            { label: 'Tucked away', icon: FolderDown, hint: tucked.length || undefined, onSelect: () => nav.go('/tucked') },
            { label: 'What floats back up', icon: SlidersHorizontal, onSelect: () => setSettings(true) },
          ]}
        />
      )}
    >
      {children}
      <Sheet open={settings} onClose={() => setSettings(false)} title="What floats back up" description="Just for you. Nothing here changes what your partner sees.">
        <div className="flex flex-col gap-3 pb-2">
          <Switch label="Show what washes back up" description="Moments from this date, on the timeline and on Home." value={switches.echoes} onChange={switches.setEchoes} />
          <Switch label="Resurface laughs" description="On a quiet day, one from the vault now and then." value={switches.laughs} onChange={switches.setLaughs} />
        </div>
      </Sheet>
    </Screen>
  );
}
