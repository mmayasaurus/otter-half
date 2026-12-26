// The art sheet: http://127.0.0.1:5173/src/kits/arcade-board-kit/dev/demo.html?theme=dark&seed=abc&y=1200 (y scrolls down)
// Works signed out, with stand-in otters. Signed in, it draws the couple's own two.
import { createRoot } from 'react-dom/client';
import { useSession } from '@/core/sdk';
import { BoardKitGallery } from '../index';

const query = new URLSearchParams(window.location.search);
const theme = query.get('theme');
if (theme === 'dark' || theme === 'light') document.documentElement.dataset.theme = theme;

/** The gallery loads lazily, so keep trying until the page is long enough to scroll there. */
function scrollDown(el: HTMLDivElement | null, tries = 300): void {
  const y = Number(query.get('y') ?? 0);
  if (!el || !(y > 0) || tries <= 0) return;
  el.scrollTo(0, y);
  if (el.scrollTop < y) setTimeout(() => scrollDown(el, tries - 1), 100);
}

function Demo() {
  const { space } = useSession();
  // Sorted by id so both phones draw the couple in the same order.
  const members = space ? [...space.members].sort((a, b) => (a.id < b.id ? -1 : 1)) : undefined;
  return <BoardKitGallery seed={query.get('seed') ?? undefined} members={members} />;
}

createRoot(document.getElementById('root')!).render(
  <div style={{ height: '100dvh', overflow: 'auto' }} ref={scrollOnce}>
    <Demo />
  </div>,
);

function scrollOnce(el: HTMLDivElement | null): void {
  scrollDown(el);
}
