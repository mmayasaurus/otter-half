// Mounts the gallery as a full-screen overlay on whatever page imports this file. Browser checks load it
// through the dev server — import('/src/kits/arcade-board-kit/gallery-mount.tsx') — because a kit has no route.
// Options are read from globalThis.__boardKitGallery = { seed }.

import { createRoot, type Root } from 'react-dom/client';
import { useMembers } from '@/core/sdk';
import { BoardKitGallery } from './components/BoardKitGallery';

declare global {
  // eslint-disable-next-line no-var
  var __boardKitGallery: { seed?: string | number } | undefined;
}

function Mounted() {
  const members = useMembers();
  // Sorted by id so both phones draw the couple in the same order (useMembers puts "me" first).
  const crew = [...members].sort((a, b) => (a.id < b.id ? -1 : 1));
  return <BoardKitGallery seed={globalThis.__boardKitGallery?.seed} members={crew} />;
}

let root: Root | null = null;

export function mountGallery(): void {
  if (root) return;
  const host = document.createElement('div');
  host.id = 'board-kit-gallery-host';
  host.className = 'bg-bg';
  host.style.cssText = 'position:fixed;inset:0;z-index:2147483000;overflow:auto';
  document.body.append(host);
  root = createRoot(host);
  root.render(<Mounted />);
}

mountGallery();
