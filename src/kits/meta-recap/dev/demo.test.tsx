// @vitest-environment happy-dom
// The demo page draws every view it documents.
import { afterEach, beforeAll, expect, it, vi } from 'vitest';

// The first import reads the whole UI kit; it gets its own time budget.
beforeAll(async () => {
  document.body.innerHTML = '<div id="root"></div>';
  await import('./demo');
  vi.resetModules();
}, 60_000);
afterEach(() => vi.resetModules());

it.each([
  ['home', 'The Cove'], ['report', 'Next'], ['quiet', 'Next'], ['stacked', 'Wren left a laugh'], ['sea', 'At sea'], ['raftday', 'Raft Day 1'],
  ['season', 'First Season Together'], ['shelf', 'Earlier'], ['empty', 'Tide Report'], ['wiped', ''],
])('draws %s', async (view, words) => {
  window.history.replaceState(null, '', `/src/kits/meta-recap/dev/demo.html?view=${view}`);
  document.body.innerHTML = '<div id="root"></div>';
  await import('./demo');
  await vi.waitFor(() => expect(document.querySelector('h1, h2')).not.toBeNull(), 4000);
  expect(document.body.textContent).toContain(words);
}, 15_000);
