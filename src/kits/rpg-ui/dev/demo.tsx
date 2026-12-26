// Dev only, never part of the app: http://127.0.0.1:5173/src/kits/rpg-ui/dev/demo.html
// ?page=battle|chips|cards|items|rewards|dice|sealed|scenes|waiting|screen|notices|sounds|pair   ?theme=light|dark
import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { Spinner, UiRoot } from '@/core/ui';
import { RpgUiGallery } from '../index';

const theme = new URLSearchParams(window.location.search).get('theme');
if (theme) document.documentElement.dataset.theme = theme === 'dark' ? 'dark' : 'light';
const root = document.getElementById('root');
if (root) createRoot(root).render(<StrictMode><Suspense fallback={<Spinner />}><RpgUiGallery /></Suspense><UiRoot /></StrictMode>);
