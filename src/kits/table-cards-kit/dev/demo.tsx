// http://127.0.0.1:5173/src/kits/table-cards-kit/dev/demo.html — needs no session.
// ?theme=dark for Night Cove, ?tab=table|cards|zones|phones for another shelf.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Screen, UiRoot } from '@/core/ui';
import { CardsGallery } from '../index';

const theme = new URLSearchParams(location.search).get('theme');
if (theme === 'dark' || theme === 'light') document.documentElement.dataset.theme = theme;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <UiRoot />
    <Screen title="Playing cards" tone="play">
      <CardsGallery />
    </Screen>
  </StrictMode>,
);
