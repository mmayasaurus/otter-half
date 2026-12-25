// Playground entry: http://127.0.0.1:5173/src/kits/party-canvas-kit/dev/demo.html
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { getPref, PREF } from '@/core/prefs';
import { Playground } from './Playground';

const theme = new URLSearchParams(location.search).get('theme') ?? getPref<string>(PREF.theme, 'system');
document.documentElement.dataset.theme = theme;
createRoot(document.getElementById('root')!).render(<StrictMode><Playground /></StrictMode>);
