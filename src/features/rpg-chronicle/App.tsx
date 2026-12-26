// The Yarn: one book with four tabs. It reads what the rest of the Adventure has done and writes only a bookmark.
import { lazy, Suspense, useEffect, useRef, type JSX } from 'react';
import { useNav } from '@/core/nav';
import { db } from '@/core/sdk';
import { Tabs, toast } from '@/core/ui';
import type { YarnEntry } from '@/kits/rpg-engine';
import { COLLECTIONS, RpgGate, rpgLinks, rpgMoments, useCampaign, useParty, useYarn } from '@/kits/rpg-save';
import { RpgNotice, RpgScreen, RpgUiProvider } from '@/kits/rpg-ui';
import { say, type StringKey } from './content/strings';
import { Chapter } from './Chapter';
import { Chapters } from './Chapters';
import { facts } from './logic/facts';
import { parentOf, resolveEntry } from './logic/resolve';
import { ScenePage } from './ScenePage';
import { Settled } from './Settled';
import { SoFar } from './SoFar';
import { chaptersSoFar } from './sources';
import { Splices } from './Splices';
import { closeBook, openBook } from './visit';
import './chronicle.css';

const Dev = import.meta.env.DEV ? lazy(() => import('./dev')) : null;

const TABS = [
  { value: '/', label: 'tab.sofar' }, { value: '/c', label: 'tab.chapters' }, { value: '/splices', label: 'tab.splices' }, { value: '/settled', label: 'tab.settled' },
] as const satisfies readonly { value: string; label: StringKey }[];
type Tab = (typeof TABS)[number]['value'];

const FIND_MS = 3000;
/** `rpgLinks.yarn(id)` lands here and is sent on to wherever the entry lives (spec 4.9). */
function Finder({ id }: { id: string }): JSX.Element {
  const nav = useNav();
  const go = useRef(nav.go);
  go.current = nav.go;
  useEffect(() => {
    let live = true;
    const land = (path: string): void => { live = false; go.current(path, { replace: true }); };
    const look = (): boolean => {
      const entry = live ? db.get<YarnEntry>(COLLECTIONS.yarn, id)?.data : undefined;
      if (entry) land(resolveEntry(facts({ ...entry, id })));
      return entry !== undefined;
    };
    const lost = (): void => {
      if (!live || look()) return;
      land('/c');
      toast(say('link.later'), { key: 'yarn-link' });
    };
    const timer = setTimeout(lost, FIND_MS);
    const off = db.subscribe(COLLECTIONS.yarn, look);
    // a link that arrives with a notice can be quicker than its entry: ask once more, then wait out the three seconds
    if (!look()) void db.refresh(COLLECTIONS.yarn).then((fresh) => { if (!look() && !fresh) lost(); }, lost);
    return () => { live = false; clearTimeout(timer); off(); };
  }, [id]);
  return <RpgScreen title={say('book')}><RpgNotice kind="loading" /></RpgScreen>;
}

function Tabbed({ tab, children }: { tab: Tab; children: JSX.Element }): JSX.Element {
  const nav = useNav();
  return (
    <RpgScreen
      title={say('book')}
      banner={(
        <Tabs
          label={say('tabs')} idPrefix="yarn" value={tab} tabs={TABS.map((t) => ({ value: t.value, label: say(t.label) }))}
          onChange={(path) => nav.go(path, { replace: true })}
        />
      )}
    >
      <div role="tabpanel" id={`yarn-panel-${tab}`} aria-labelledby={`yarn-tab-${tab}`} className="pb-6">{children}</div>
    </RpgScreen>
  );
}

/** Chapters past the current one appear nowhere, not even to somebody who types an address (spec 3.3). */
function useAhead(chapterId: string | undefined): boolean {
  const { campaign } = useCampaign();
  const told = useYarn({ chapterId: chapterId ?? '', limit: 1 }).length > 0;
  return chapterId !== undefined && campaign !== null && !told && !campaign.linesTied.includes(chapterId)
    && !chaptersSoFar(campaign, null).some((c) => c.id === chapterId);
}

function Pages(): JSX.Element | null {
  const nav = useNav();
  const { me } = useParty();
  const mine = me !== undefined;
  useEffect(() => { if (mine) void rpgMoments.firstTry('rpg-chronicle').catch(() => undefined); }, [mine]);
  useEffect(() => { openBook(); return closeBook; }, []);

  const entry = nav.match('/e/:id');
  const scene = nav.match('/c/:chapterId/s/:runId');
  const row = nav.match('/c/:chapterId/e/:entryId');
  const chapter = nav.match('/c/:chapterId');
  const splice = nav.match('/splices/:id');
  const slot = nav.match('/settled/:family/:tier');
  const known = entry ?? scene ?? row ?? chapter ?? splice ?? slot ?? (TABS.some((t) => t.value === nav.path) ? {} : null);
  const ahead = useAhead((scene ?? row ?? chapter)?.chapterId);
  useEffect(() => { if (!known || ahead) nav.go(ahead ? '/c' : parentOf(nav.path), { replace: true }); }, [known, ahead, nav]);
  if (ahead) return null;

  if (entry) return <Finder key={entry.id} id={entry.id!} />;
  if (scene) return <ScenePage key={scene.runId} chapterId={scene.chapterId!} runId={scene.runId!} />;
  if (row) return <Chapter key={row.chapterId} chapterId={row.chapterId!} target={row.entryId!} />;
  if (chapter) return <Chapter key={chapter.chapterId} chapterId={chapter.chapterId!} />;
  if (nav.path === '/c') return <Tabbed tab="/c"><Chapters /></Tabbed>;
  if (splice || nav.path === '/splices') return <Tabbed tab="/splices"><Splices open={splice?.id} /></Tabbed>;
  if (slot || nav.path === '/settled') return <Tabbed tab="/settled"><Settled open={slot ? { family: slot.family!, tier: Number(slot.tier) } : undefined} /></Tabbed>;
  return known ? <Tabbed tab="/"><SoFar /></Tabbed> : null;
}

function NoHero(): JSX.Element {
  const nav = useNav();
  const hub = rpgLinks.parse(rpgLinks.hub());
  return <RpgScreen title={say('book')}><RpgNotice kind="no-hero" onAction={() => { if (hub) nav.open(hub.moduleId, hub.rest); }} /></RpgScreen>;
}

export default function App(): JSX.Element {
  const nav = useNav();
  if (Dev && /^\/dev(\/|$)/.test(nav.path)) return <Suspense fallback={null}><Dev /></Suspense>;
  return <RpgGate whenNone={<NoHero />}><RpgUiProvider quiet><Pages /></RpgUiProvider></RpgGate>;
}
