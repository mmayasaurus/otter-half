// The frame of the four tabs. It stays mounted while tabs and filters change, so the bar slides and nothing flickers.
import { useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { CircleHelp } from 'lucide-react';
import { useNav } from '@/core/nav';
import { IconButton, Screen, Tabs } from '@/core/ui';
import { HowToSheet, useHowTo, useVouchCount } from '@/kits/word-play-kit';
import { HOW_TO_ART } from './art';
import { Ceremony } from './Ceremony';
import { HOW_TO, copy } from './content';
import { TAB_PATH } from './logic/route';
import type { Tab } from './logic/route';
import { MODULE } from './logic/pocket';
import { usePocket } from './store';
import type { Visit } from './store';

const STEPS = HOW_TO.map((text, i) => ({ text, art: HOW_TO_ART[i] }));

export function Frame({ tab, visit, footer, children }: {
  tab: Tab; visit: Visit; footer?: ReactNode; children: (scroller: RefObject<HTMLDivElement | null>) => ReactNode;
}) {
  const nav = useNav();
  const { album } = usePocket();
  const waiting = useVouchCount();
  const scroller = useRef<HTMLDivElement>(null);
  const howTo = useHowTo(MODULE);
  const [asked, setAsked] = useState(false);

  const shown = useRef(tab);
  useLayoutEffect(() => {
    if (shown.current !== tab && scroller.current) scroller.current.scrollTop = 0;
    shown.current = tab;
  }, [tab]);

  return (
    <Screen
      tone="play" title={copy.title} bodyRef={scroller} footer={footer}
      actions={<IconButton label={copy.howToButton} icon={CircleHelp} onClick={() => { setAsked(true); howTo.show(); }} />}
      headerExtra={
        <Tabs<Tab>
          label={copy.tabsLabel} value={tab} onChange={(next) => nav.go(TAB_PATH[next], { replace: true })}
          tabs={(Object.keys(TAB_PATH) as Tab[]).map((value) => ({
            value, label: copy.tabs[value],
            ...(value === 'vouches' && waiting > 0 ? { badge: waiting, ariaLabel: `${copy.tabs.vouches}, ${copy.vouchBadge(waiting)}` } : {}),
          }))}
        />
      }
    >
      {children(scroller)}
      {/* It opens by itself on a first visit, but an empty album has its own words of welcome. */}
      <HowToSheet
        title={copy.howToTitle} steps={STEPS} open={howTo.open && (asked || (tab === 'finds' && album.length > 0))}
        onClose={() => { setAsked(false); howTo.hide(); }}
      />
      {tab === 'finds' && !howTo.firstVisit && !howTo.open && <Ceremony milestoneSeen={visit.milestoneSeen} />}
    </Screen>
  );
}
