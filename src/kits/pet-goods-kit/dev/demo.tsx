// http://127.0.0.1:5173/src/kits/pet-goods-kit/dev/demo.html — ?only=<kinds or id prefix>&size=<px> shows just the
// pictures, ?view=cards|stall|live picks a page. The live page needs a signed-in Raft (scripts/shot.mjs makes one).
import { useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { UiRoot } from '@/core/ui';
import { CardBench } from './cards';
import { ArtGallery } from './gallery';
import { LiveBench } from './live';

const q = new URLSearchParams(location.search);
const VIEWS = ['live', 'cards', 'art'] as const;
type View = (typeof VIEWS)[number];

function Demo(): ReactNode {
  const [view, setView] = useState<View>(q.has('only') ? 'art' : (VIEWS.find((v) => v === q.get('view')) ?? 'cards'));
  return (
    <div className="min-h-dvh bg-bg p-4 text-ink" data-ready="">
      <h1 className="mb-3 text-2xl">Goods Kit</h1>
      <nav className="mb-4 flex gap-2">
        {VIEWS.map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className="min-h-11 rounded-pill bg-surface px-4 font-bold aria-pressed:bg-primary aria-pressed:text-primary-ink">{v}</button>)}
      </nav>
      {view === 'art' ? <ArtGallery /> : view === 'cards' ? <CardBench /> : <LiveBench />}
      <UiRoot />
    </div>
  );
}

const root = document.getElementById('root');
if (root) createRoot(root).render(<Demo />);
