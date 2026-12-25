import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { UiRoot } from '@/core/ui';
import Demo from '../Demo';

// ?theme=light|dark picks a theme without touching the device's saved preference.
const theme = new URLSearchParams(window.location.search).get('theme');
if (theme) document.documentElement.dataset.theme = theme;

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <Demo />
    <UiRoot />
  </StrictMode>,
);
