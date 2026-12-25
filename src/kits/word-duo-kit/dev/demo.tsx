// Demo of the kit. Open /src/kits/word-duo-kit/dev/demo.html
//   ?page=reveal | waiting | parts   the components with made-up data; no session needed
//   ?page=live                       a toy game on real synced documents; needs a signed-in phone (play.mjs signs in)
//   ?theme=dark | light   ?text=200  force a theme or a text size
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Screen, SegmentedControl, UiRoot } from '@/core/ui';
import { Live } from './Live';
import { Parts, Reveal, Waiting } from './Gallery';

const params = new URLSearchParams(window.location.search);
const theme = params.get('theme');
if (theme === 'dark' || theme === 'light') document.documentElement.dataset.theme = theme;
const text = Number(params.get('text'));
if (text > 0) document.documentElement.style.fontSize = `${text}%`;

const PAGES = [
  { value: 'reveal', label: 'Reveal' },
  { value: 'waiting', label: 'Waiting' },
  { value: 'parts', label: 'Parts' },
  { value: 'live', label: 'Live' },
] as const;
type Page = (typeof PAGES)[number]['value'];

function Demo() {
  const [page, setPage] = useState<Page>(() => PAGES.find((p) => p.value === params.get('page'))?.value ?? 'reveal');
  return (
    <Screen title="Duo Patterns" back={false}>
      <div className="flex flex-col gap-5 pb-10">
        <SegmentedControl label="Demo page" options={PAGES} value={page} onChange={setPage} />
        {page === 'reveal' ? <Reveal /> : page === 'waiting' ? <Waiting /> : page === 'parts' ? <Parts /> : <Live />}
      </div>
    </Screen>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Demo />
    <UiRoot />
  </StrictMode>,
);
