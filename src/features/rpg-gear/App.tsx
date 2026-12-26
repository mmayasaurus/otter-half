import { useEffect, useMemo } from 'react';
import { go, useNav } from '@/core/nav';
import { Button, EmptyState } from '@/core/ui';
import { useConnection } from '@/core/sdk';
import type { ContentIndex, Id } from '@/kits/rpg-engine';
import { manifest, useContent } from '@/kits/rpg-content';
import { RpgGate, rpgLinks, useCampaign } from '@/kits/rpg-save';
import { namesFromContent, RpgNotice, RpgScreen, RpgUiProvider } from '@/kits/rpg-ui';
import { COPY } from './copy';
import { GearContext, useGear } from './gear-context';
import { useGearState } from './useGearState';
import { isSlot } from './logic/adapt';
import { BreakDownProvider } from './parts/BreakDown';
import { TwinCeremony } from './parts/TwinCeremony';
import Bag from './screens/Bag';
import Bench from './screens/Bench';
import Item from './screens/Item';
import Recipe from './screens/Recipe';
import Stores from './screens/Stores';
import Tidy from './screens/Tidy';
import './gear.css';

const hub = (): void => go(rpgLinks.hub());

function NoCampaign() {
  return (
    <RpgScreen title={COPY.title} back={rpgLinks.hub()}>
      <EmptyState icon="🎒" title={COPY.noCampaignTitle} body={COPY.noCampaignBody} action={<Button onClick={hub}>{COPY.noCampaignAction}</Button>} />
    </RpgScreen>
  );
}

function Redirect({ to }: { to: string }) {
  const nav = useNav();
  useEffect(() => { nav.go(to, { replace: true }); }, [nav, to]);
  return null;
}

function Routes() {
  const nav = useNav();
  const { theirs } = useGear();
  const item = nav.match('/item/:uid');
  const recipe = nav.match('/bench/:recipeId');
  const slot = nav.match('/slot/:slot')?.slot;
  if (item) return <><Item key={item.uid} uid={item.uid!} /><TwinCeremony /></>;
  if (recipe) return <Recipe key={recipe.recipeId} recipeId={recipe.recipeId!} />;
  if (nav.path === '/partner') return theirs ? <Bag key="theirs" whose="theirs" /> : <Redirect to="/" />;
  if (nav.path === '/tidy') return <Tidy />;
  if (nav.path === '/bench') return <Bench />;
  if (nav.path === '/stores') return <Stores />;
  if (nav.path !== '/' && !isSlot(slot)) return <Redirect to="/" />;
  return <><Bag key="mine" whose="mine" slot={isSlot(slot) ? slot : undefined} /><TwinCeremony /></>;
}

function WithContent({ c }: { c: ContentIndex }) {
  const gear = useGearState(c);
  const names = useMemo(() => namesFromContent(c), [c]);
  if (!gear) {
    return (
      <RpgScreen title={COPY.title} back={rpgLinks.hub()}>
        <RpgNotice kind="no-hero" onAction={() => go(rpgLinks.hero())} />
      </RpgScreen>
    );
  }
  return (
    <GearContext value={gear}>
      <RpgUiProvider names={names}>
        <BreakDownProvider><Routes /></BreakDownProvider>
      </RpgUiProvider>
    </GearContext>
  );
}

/** Core and every chapter up to this one. When a chapter will not load, the core alone will do: its things show as wrapped. */
function Ready() {
  const { campaign } = useCampaign();
  const { online } = useConnection();
  const chapterId = campaign?.chapterId;
  const ids = useMemo<Id[]>(() => {
    const here = manifest.chapters.find((ch) => ch.id === chapterId)?.index ?? 0;
    return manifest.chapters.filter((ch) => ch.available && ch.index <= here).map((ch) => ch.id);
  }, [chapterId]);
  const full = useContent(ids);
  const core = useContent(full.status === 'missing' ? [] : ids);
  const { retry, reason } = full;
  const later = full.status === 'missing' && reason === 'offline' && online;
  useEffect(() => { if (later) retry(); }, [later, retry]);

  const c = full.index ?? core.index;
  if (c) return <WithContent c={c} />;
  const missing = full.status === 'missing' && core.status === 'missing';
  return (
    <RpgScreen title={COPY.title} back={rpgLinks.hub()}>
      {missing
        ? <RpgNotice kind={core.reason === 'offline' ? 'offline' : 'error'} onRetry={() => { full.retry(); core.retry(); }} />
        : <RpgNotice kind="loading" />}
    </RpgScreen>
  );
}

export default function App() {
  return <RpgGate whenNone={<NoCampaign />}><Ready /></RpgGate>;
}
