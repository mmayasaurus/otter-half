// Standalone demo of the kit: http://127.0.0.1:5173/src/kits/us-common-kit/dev/demo.html
//   ?only=art,who,refs,thanks,sky,waves,skies,keep,moments   show some sections (default: all)
//   ?theme=light|dark      ?y=600 scrolls down
// Opened by hand it makes a throwaway development pair, signs this tab in as one half of it and offers a link
// for the other half. The scripts (shot, play) bring their own sign-in.
import { createRoot } from 'react-dom/client';

const PARTNER_LINK = 'us-common-kit.demo.partner';

async function signIn(): Promise<void> {
  if (location.hash.includes('devtoken=') || sessionStorage.getItem(PARTNER_LINK) !== null) return;
  // The scripts' sign-in, or an earlier visit in this tab.
  if (Object.keys(sessionStorage).length > 0) return;
  const answer = await fetch('/api/dev/pair', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  if (!answer.ok) throw new Error(`The local Worker answered ${answer.status}. Start it with: bash scripts/dev-up.sh`);
  const pair = (await answer.json()) as { a: { token: string }; b: { token: string } };
  sessionStorage.setItem(PARTNER_LINK, `${location.pathname}#devtoken=${pair.b.token}`);
  history.replaceState(null, '', `${location.pathname}${location.search}#devtoken=${pair.a.token}`);
}

const theme = new URLSearchParams(location.search).get('theme');
if (theme === 'dark' || theme === 'light') document.documentElement.dataset.theme = theme;

const root = createRoot(document.getElementById('root')!);
try {
  await signIn();
  // Imported after the sign-in: the SDK reads the token when it is first loaded.
  const { loadFeatures } = await import('@/core/registry');
  await loadFeatures();
  const { DemoApp } = await import('./DemoApp');
  root.render(<DemoApp partnerLink={sessionStorage.getItem(PARTNER_LINK)} />);
} catch (error) {
  root.render(<p style={{ padding: 24 }}>The demo could not start. {error instanceof Error ? error.message : String(error)}</p>);
}
