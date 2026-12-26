// @vitest-environment happy-dom
import { StrictMode, act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { useWhenGone } from './gone';

/** The shape of a sheet: open until closed, drawn only while its feature is visible. */
function Sheet({ visible }: { visible: boolean }) {
  const [open, setOpen] = useState(true);
  useWhenGone(visible, () => setOpen(false));
  return visible && open ? <p>sheet</p> : null;
}

let box: HTMLElement;
let root: ReturnType<typeof createRoot>;
const show = (visible: boolean) => act(async () => root.render(<StrictMode><Sheet visible={visible} /></StrictMode>));
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  box = document.createElement('div');
  root = createRoot(box);
});
afterEach(() => act(async () => root.unmount()));

it('a sheet whose feature went away stays closed when the feature returns', async () => {
  await show(true);
  expect(box.textContent).toBe('sheet');
  await show(false);
  await show(true);
  expect(box.textContent).toBe('');
});

it('a feature that is still loading does not count as gone', async () => {
  await show(false);
  await show(true);
  expect(box.textContent).toBe('sheet');
});
