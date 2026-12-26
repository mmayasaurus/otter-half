import { useEffect, useRef, useState, type JSX } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { cx, IconButton, TabPanel, Tabs } from '@/core/ui';
import { HeroPortrait, HeroSilhouette } from '@/kits/rpg-art';
import type { HeroBuild, MemberId } from '@/kits/rpg-engine';
import { sealCtx, useEquipped, useSealedPair, type HeroTab } from '@/kits/rpg-save';
import { namesFromContent, RpgScreen } from '@/kits/rpg-ui';
import { say, SHEET, WIZARD } from '../content/copy';
import { gearArt } from '../core';
import { KNACK_LEVELS, nextTier, pendingChoices } from '../growth';
import { paths, TABS } from '../routes';
import { hubPath, useSeen, useWorld } from '../saveReads';
import { useKeepHero } from '../useKeepHero';
import { HowIPlay } from './HowIPlay';
import { EmptySheet } from './EmptySheet';
import { GrowthTab } from './tabs/GrowthTab';
import { KnacksTab } from './tabs/KnacksTab';
import { OrdersTab } from './tabs/OrdersTab';
import { SheetTab } from './tabs/SheetTab';
import { SkillsTab } from './tabs/SkillsTab';
import type { TabProps } from './tabs/types';

const TAB_NAME: Record<HeroTab, string> = { sheet: 'Sheet', skills: 'Skills', growth: 'Growth', orders: 'Orders', knacks: 'Knacks' };

function SwitchButton({ hero, name, on, onClick }: { hero: HeroBuild | undefined; name: string; on: boolean; onClick(): void }): JSX.Element {
  const { c } = useWorld();
  const art = gearArt(c, useEquipped(hero?.memberId ?? 'nobody'));
  return (
    <button
      type="button" aria-current={on ? 'page' : undefined} onClick={onClick}
      className={cx('flex min-h-13 min-w-0 flex-1 items-center gap-2 rounded-control border-2 px-2 py-1 text-left transition-[border-color,background-color,scale] active:scale-[.98]', on ? 'border-primary bg-surface shadow-card' : 'border-transparent bg-surface/50')}
    >
      {hero ? <HeroPortrait look={hero.look} size={40} gearArt={art} /> : <HeroSilhouette size={40} />}
      <span className="min-w-0 truncate font-display text-base leading-tight font-semibold">{name}</span>
    </button>
  );
}

/** One Tender, five tabs, and a switch to the other half. `memberId` null: nobody is on the raft with me yet. */
export function SheetFrame({ memberId, tab }: { memberId: MemberId | null; tab: HeroTab }): JSX.Element {
  const nav = useNav();
  const w = useWorld();
  const { c, camp, party, partner, partnerName, me, myHero, theirHero } = w;
  useKeepHero(w);
  const [seen, markSeen] = useSeen();
  const [how, setHow] = useState(false);
  // every tab starts at its top, wherever the last one was left
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => { top.current?.scrollIntoView({ block: 'end' }); }, [memberId, tab]);
  const mine = memberId === me.id;
  const hero = mine ? myHero : memberId ? theirHero : undefined;
  const filled = camp?.knacks ?? [];
  const tier = nextTier(filled, party.level);
  const seal = useSealedPair(sealCtx('knack', tier ? KNACK_LEVELS[tier - 1]! : 8));
  const pending = mine && myHero ? pendingChoices(myHero, party.level, { filled, hasPair: theirHero !== undefined, mineSealed: Boolean(seal.mine?.locked) }, seen) : [];

  const go = (id: MemberId | null, t: HeroTab): void => { sfx.play('tap'); nav.go(id ? paths.hero(id, t) : '/h/other', { replace: true }); };
  const props: TabProps | null = hero ? { w, hero, mine, pending, seen, markSeen, goTab: (t) => go(memberId, t) } : null;
  const other = theirHero?.name ?? (partner ? say(WIZARD.otherSpot, { partner: partnerName }) : 'Fray');
  return (
    <RpgScreen
      title={say(SHEET.title)} subtitle={say(SHEET.shared, { n: party.level })} back={hubPath()} onBack={hubPath() ? undefined : nav.home} names={namesFromContent(c)}
      actions={mine ? <IconButton label="How I play" icon={SlidersHorizontal} onClick={() => setHow(true)} /> : undefined}
      banner={(
        <div className="flex flex-col gap-1.5 px-4 pt-1">
          {myHero && (
            <nav aria-label="Whose Tender" className="flex gap-2">
              <SwitchButton hero={myHero} name={myHero.name} on={mine} onClick={() => go(me.id, tab)} />
              <SwitchButton hero={theirHero} name={other} on={!mine} onClick={() => go(partner?.id ?? null, tab)} />
            </nav>
          )}
          {props && (
            <Tabs
              label="Parts of the sheet" value={tab} idPrefix="hero" onChange={(t) => go(memberId, t)}
              tabs={TABS.map((t) => {
                const news = pending.some((p) => p.tab === t);
                return {
                  value: t, ariaLabel: news ? `${TAB_NAME[t]}, ${say(SHEET.news)}` : TAB_NAME[t],
                  label: <span className="relative">{TAB_NAME[t]}{news && <span aria-hidden className="absolute -top-0.5 -right-2 size-2 rounded-full bg-accent" />}</span>,
                };
              })}
            />
          )}
        </div>
      )}
    >
      <div ref={top} />
      {props ? (
        // a new person or tab starts with fresh local state
        <TabPanel key={`${memberId}-${tab}`} idPrefix="hero" value={tab} className="relative transition-opacity duration-200 starting:opacity-0">
          {tab === 'sheet' && <SheetTab {...props} />}
          {tab === 'skills' && <SkillsTab {...props} />}
          {tab === 'growth' && <GrowthTab {...props} />}
          {tab === 'orders' && <OrdersTab {...props} />}
          {tab === 'knacks' && <KnacksTab {...props} />}
        </TabPanel>
      ) : <EmptySheet partner={memberId ? partner : null} />}
      <HowIPlay open={how} onClose={() => setHow(false)} />
    </RpgScreen>
  );
}
