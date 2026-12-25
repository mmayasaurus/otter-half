// The Compass on its own: http://127.0.0.1:5173/src/kits/meta-hub/dev/demo.html
//   ?page=hub | play | together | cove | adventure | settings | issues   what to show first
//   ?real=1          the repository's own features instead of the examples
//   ?theme=dark      theme
// Signs itself in to a throwaway Raft on the local Worker when the tab has no session.
import { StrictMode, useEffect, useState, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { back, go, useNav } from '@/core/nav';
import { InboxScreen, ToastHost } from '@/core/notify';
import { useSession } from '@/core/sdk';
import { Button, Screen, UiRoot } from '@/core/ui';
import { EXAMPLES, SPICY, UNLISTED, BARE, FEATURES, hub, make } from '../__fixtures__/manifests';
import HubRuntime from '../blocks/HubRuntime';
import HubSettings from '../blocks/HubSettings';
import { getHubFeature, pinFeatures } from '../features';
import PillarRoute from '../screens/PillarRoute';
import { validateManifest } from '../validate';

const query = new URLSearchParams(window.location.search);
const theme = query.get('theme');
if (theme) document.documentElement.dataset.theme = theme;
const page = query.get('page') ?? 'hub';

const MORE = [
  make('word-fixture-tangle', { title: 'Seaweed Tangle', tagline: 'Untangle the letters before the tide turns', icon: '🌿', models: ['versus', 'async-turns'], soloPlay: 'full' }),
  make('word-fixture-hush', { title: 'Hush Words', tagline: 'Say it without saying it', icon: '🤫', models: ['same-room'], soloPlay: 'prepare', offlineSolo: false }),
  make('word-fixture-bay', { title: 'Alphabet Bay', tagline: 'Every letter finds a harbour', icon: '🔤', models: ['coop'], minutes: [6, 12] }),
  make('arcade-fixture-skip', { title: 'Skipping Stones', tagline: 'Flick, skim and count the hops', icon: '🪨' }),
  make('arcade-fixture-kite', { title: 'Kite Weather', tagline: 'Hold the string, mind the gulls', icon: '🪁', soloPlay: 'stand-in' }),
  make('us-fixture-jar', { title: 'Kindness Jar', tagline: 'Small thanks, kept for grey days', icon: '🫙', shelf: 'remember', models: ['shared-state'] }),
];
if (query.get('real') !== '1') pinFeatures([...FEATURES, ...MORE, hub(SPICY), hub(UNLISTED), hub(BARE)]);

function Issues(): ReactElement {
  const files = import.meta.glob<{ default: { id: string } }>('/src/features/*/feature.ts');
  const [rows, setRows] = useState<string[]>([]);
  useEffect(() => {
    void Promise.allSettled(
      Object.entries(files).map(async ([path, load]) => validateManifest((await load()).default, { folder: path.split('/')[3] })),
    ).then((all) => setRows(all.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])).map((i) => `${i.id}: ${i.rule}, ${i.message}`)));
    // The file list is fixed at build time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Screen title="Manifest advice" subtitle={`${rows.length} notes on the real features, ${EXAMPLES.flatMap((m) => validateManifest(m)).length} on the examples`} back={false}>
      <ul className="flex flex-col gap-2 text-[0.9rem] [overflow-wrap:anywhere]">{rows.map((r) => <li key={r}>{r}</li>)}</ul>
    </Screen>
  );
}

function Stage(): ReactElement {
  const { featureId, full } = useNav();
  if (featureId) {
    const f = getHubFeature(featureId);
    return (
      <Screen title={f?.title ?? featureId} subtitle="A stand-in for the real screen" back={back}>
        <Button onClick={() => go('/hub')}>To the Compass</Button>
      </Screen>
    );
  }
  if (full.endsWith('.html') && page === 'issues') return <Issues />;
  if (full.endsWith('.html') && page === 'settings') return <Screen title="Settings" back={false}><HubSettings /></Screen>;
  if (full.startsWith('/inbox')) return <InboxScreen />;
  return <PillarRoute />;
}

function Demo(): ReactElement {
  const { status } = useSession();
  useEffect(() => {
    if (status !== 'signed-out') return;
    void fetch('/api/dev/pair', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
      .then((r) => r.json())
      .then((pair) => {
        window.location.hash = `devtoken=${pair.a.token}`;
        window.location.reload();
      });
  }, [status]);
  // Pages live at real paths, so that links, filters and Back behave as they do in the app.
  useEffect(() => {
    if (status === 'ready' && !['settings', 'issues'].includes(page) && window.location.pathname.endsWith('.html')) {
      const rest = new URLSearchParams(window.location.search);
      ['page', 'theme', 'real'].forEach((k) => rest.delete(k));
      go(`/${page}${rest.size > 0 ? `?${rest}` : ''}`, { replace: true });
    }
  }, [status]);
  if (status !== 'ready') return <p className="p-6">Rigging the raft…</p>;
  return (
    <>
      <div className="h-dvh"><Stage /></div>
      <HubRuntime />
      <ToastHost />
    </>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><Demo /><UiRoot /></StrictMode>);
