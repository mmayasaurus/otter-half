// The kit's own page. Plain: a gallery of everything, no sign-in needed. ?bench=<id>: one board shared by two phones.
// Presets for screenshots: ?theme=dark &board=nightwater &style=pebble &flip=1 &part=<part id>. Development only.
import { StrictMode, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { UiRoot } from '@/core/ui';
import { Gallery } from './Gallery';
import { SharedBoard } from './SharedBoard';

const query = new URLSearchParams(location.search);
const theme = query.get('theme');
if (theme) document.documentElement.dataset.theme = theme;

function Page(): ReactElement {
  const bench = query.get('bench');
  return bench ? <SharedBoard id={bench} /> : <Gallery query={query} />;
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <Page />
    <UiRoot />
  </StrictMode>,
);
