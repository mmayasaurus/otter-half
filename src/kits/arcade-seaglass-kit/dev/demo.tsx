// Standalone page: http://127.0.0.1:5173/src/kits/arcade-seaglass-kit/dev/demo.html
//   ?level=41 a bundled level · ?level=free a score run · ?level=zoo every kind of piece on one board
//   &seed=7 &theme=dark &tint=1 &calm=1 &hint=1500 &bare=1 (hides the controls) &at=win|last|due|end
// two-phones.play.mjs changes boards without a reload through window.__sgOpen('level=22&seed=5').
import { createRoot } from 'react-dom/client';
import { Sandbox } from './SandboxPage';

declare global { interface Window { __sgOpen?: (query: string) => void; } }

const first = window.location.search;
const theme = new URLSearchParams(first).get('theme');
if (theme === 'dark' || theme === 'light') document.documentElement.dataset.theme = theme;

const root = createRoot(document.getElementById('root')!);
let opened = 0;
window.__sgOpen = (query) => root.render(
  <div style={{ height: '100dvh', overflow: 'auto' }} className="bg-bg text-ink">
    <Sandbox key={++opened} query={new URLSearchParams(query)} />
  </div>,
);
window.__sgOpen(first);
