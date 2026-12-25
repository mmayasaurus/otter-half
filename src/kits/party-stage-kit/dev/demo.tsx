// Standalone page for the Stage Kit gallery (dev server only; never part of the app bundle).
//   /src/kits/party-stage-kit/dev/demo.html                       everything
//   …/demo.html?only=reveal,after&theme=dark&motion=reduced       some sections, a theme, reduced motion
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { UiRoot } from '@/core/ui';
import { useSession } from '@/core/sdk';
import { PREF, getPref, usePref } from '@/core/prefs';
import Gallery, { GALLERY_SECTIONS } from '../gallery/Gallery';

const query = new URLSearchParams(window.location.search);
const only = GALLERY_SECTIONS.filter((s) => (query.get('only') ?? '').split(',').includes(s));
document.documentElement.dataset.theme = query.get('theme') ?? getPref<string>(PREF.theme, 'system');

function Demo() {
  const session = useSession();
  const [reduced, setReduced] = usePref<boolean>(PREF.reducedMotion, false);
  if (query.get('motion') === 'reduced' && !reduced) setReduced(true);
  if (session.status === 'loading') return <p data-oh-loading="" className="p-6">Loading the gallery…</p>;
  return <main className="h-[100dvh] overflow-y-auto overflow-x-hidden"><Gallery only={only.length > 0 ? only : undefined} /></main>;
}

// A hot update runs this file again: keep the first root instead of making a second one on the same element.
const host = document.getElementById('root') as HTMLElement & { stageRoot?: Root };
host.stageRoot ??= createRoot(host);
host.stageRoot.render(<StrictMode><Demo /><UiRoot /></StrictMode>);
