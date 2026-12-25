// The whole Logbook on a pretend phone: no session, no server. http://127.0.0.1:5173/src/kits/meta-keepsakes/dev/demo.html
// ?scene=full|young|empty|solo  ?go=/logbook/sets  ?theme=dark  ?toast=raft|mine|many|top  ?panel=1 opens the controls.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@/styles.css';
import { go } from '@/core/nav';
import { Button, Sheet, Stack, UiRoot } from '@/core/ui';
import { LogbookContext } from '../context';
import { ItemTile, KeystoneBadge, SetProgress } from '../components';
import Logbook from '../screens/Logbook';
import { ToastLayer } from '../toasts';
import { DAY } from './fakeRaft';
import { seed, type Demo, type Scene } from './seed';

const query = new URLSearchParams(location.search);
document.documentElement.dataset.theme = query.get('theme') ?? 'light';
const demo = await seed((query.get('scene') ?? 'full') as Scene);
Object.assign(window, { __demo: demo });

const pouches = (n: number) => ({ sent: { ann: n }, opened: {} });
/** Raises a few tiers right now, so that the real toast logic has something to show. */
async function wave({ me }: Demo, kind: string): Promise<void> {
  if (kind === 'mine') me.ambient({ pouches: pouches(1) });
  else if (kind === 'raft') me.book.bumpStat('meta-onboarding.cratesBoth', 1, { for: 'raft' });
  else if (kind === 'top') me.book.bumpStat('meta-onboarding.cratesBoth', 7, { for: 'raft' });
  else {
    me.ambient({ pouches: pouches(15) });
    me.book.bumpStat('meta-onboarding.cratesBoth', 4, { for: 'raft' });
  }
  await me.book.engine.run();
}

async function partnerJoins({ me, partner }: Demo): Promise<void> {
  if (!partner) return;
  for (const def of me.book.core.registry.sets()) {
    for (const id of me.book.core.world()!.setView(def).pool.filter((x) => x.endsWith('-l'))) {
      if (await partner.book.keepsakes.trade(id, id.replace(/-l$/, '-r'))) return;
    }
  }
}

function Panel() {
  const [open, setOpen] = useState(query.get('panel') === '1');
  const act = (work: () => Promise<unknown> | void) => () => {
    setOpen(false);
    void work();
  };
  return (
    <>
      <button
        type="button" onClick={() => setOpen(true)} aria-label="Demo controls"
        className="fixed right-2 bottom-2 z-50 grid size-11 place-items-center rounded-full bg-ink text-lg text-bg opacity-60"
      >🎛️</button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Demo controls">
        <Stack gap={4}>
          <div className="flex flex-wrap gap-2">
            {['raft', 'mine', 'many'].map((kind) => <Button key={kind} size="sm" onClick={act(() => wave(demo, kind))}>Toast: {kind}</Button>)}
            <Button size="sm" onClick={act(() => partnerJoins(demo))}>Partner joins a pair</Button>
            <Button size="sm" onClick={act(() => { demo.raft.clock += 8 * DAY; demo.me.ambient({ bondLevel: demo.me.book.core.ambient().bondLevel + 1 }); })}>Eight quiet days</Button>
            {(['full', 'young', 'empty', 'solo'] as const).map((s) => (
              <Button key={s} size="sm" variant="secondary" onClick={() => { location.href = `/src/kits/meta-keepsakes/dev/demo.html?scene=${s}`; }}>{s}</Button>
            ))}
            <Button size="sm" variant="secondary" onClick={() => { const { dataset } = document.documentElement; dataset.theme = dataset.theme === 'dark' ? 'light' : 'dark'; }}>Theme</Button>
          </div>
          <SetProgress setId="meta-keepsakes.tideline-twins" compact />
          <div className="flex flex-wrap items-center gap-4">
            <KeystoneBadge id="word-dive.deep-divers" size={72} showTitle />
            <KeystoneBadge id="meta-keepsakes.play-on" size={72} showTitle />
            <ItemTile itemId="meta-keepsakes.far-reef-twins.sunrise-scallop-l" />
            <ItemTile itemId="word-dive.torn-maps.reef-l" />
            <ItemTile itemId="pet-garden.window-box.basil" />
          </div>
        </Stack>
      </Sheet>
    </>
  );
}

if (!location.pathname.startsWith('/logbook')) go(query.get('go') ?? '/logbook', { replace: true });
createRoot(document.getElementById('root')!).render(
  <LogbookContext.Provider value={demo.me.book}>
    <div className="h-dvh"><Logbook /></div>
    <ToastLayer />
    <Panel />
    <UiRoot />
  </LogbookContext.Provider>,
);
const toastKind = query.get('toast');
if (toastKind) setTimeout(() => void wave(demo, toastKind), 600);
