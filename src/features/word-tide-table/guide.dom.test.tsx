// @vitest-environment happy-dom
// The how-to sheet on a phone that is slow to read its settings.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const kit = vi.hoisted(() => ({ open: false, firstVisit: true, show: vi.fn(), hide: vi.fn() }));
vi.mock('@/kits/word-play-kit', async (original) => ({ ...(await original<object>()), useHowTo: () => ({ ...kit }) }));

import { useGuide } from './Sheets';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;
let guide: ReturnType<typeof useGuide>;
function Probe(): null {
  guide = useGuide('x');
  return null;
}
const draw = (): Promise<void> => act(async () => root.render(<Probe />));

beforeEach(async () => {
  Object.assign(kit, { open: false, firstVisit: true });
  root = createRoot(document.createElement('div'));
  await draw();
});
afterEach(() => act(async () => root.unmount()));

it('opens by itself on a first visit', async () => {
  kit.open = true;
  await draw();
  expect(guide.open).toBe(true);
});
it('leaves when the phone remembers late that it was seen, and still opens on demand', async () => {
  kit.open = true;
  await draw();
  kit.firstVisit = false;
  await draw();
  expect(guide.open).toBe(false);
  await act(async () => guide.show());
  expect(guide.open).toBe(true);
  kit.open = false;
  await act(async () => guide.hide());
  expect(guide.open).toBe(false);
  expect(kit.hide).toHaveBeenCalledTimes(1);
});
