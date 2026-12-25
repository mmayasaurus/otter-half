// Development page: http://127.0.0.1:5173/src/kits/word-play-kit/dev/demo.html?view=board&theme=dark
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { UiRoot } from '@/core/ui';
import Gallery from './Gallery';

const theme = new URLSearchParams(location.search).get('theme');
if (theme) document.documentElement.dataset.theme = theme;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Gallery />
    <UiRoot />
  </StrictMode>,
);
