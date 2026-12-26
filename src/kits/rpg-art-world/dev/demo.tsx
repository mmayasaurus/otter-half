// World Art's own page: every drawing in every state, no sign-in. Development only.
// http://127.0.0.1:5173/src/kits/rpg-art-world/dev/demo.html?view=ends&theme=dark
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { UiRoot } from '@/core/ui';
import { WorldArtGallery } from '..';

const theme = new URLSearchParams(window.location.search).get('theme');
if (theme) document.documentElement.dataset.theme = theme;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WorldArtGallery />
    <UiRoot />
  </StrictMode>,
);
