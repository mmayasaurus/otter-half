// A hand's order, sort mode and lifted cards are private to the phone. The surest way to keep it so: nothing
// but the gallery's sandbox can even reach the synced document store.
import { expect, it } from 'vitest';

const sources = import.meta.glob<string>('./**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true });

it('only the gallery sandbox talks to the SDK', () => {
  const shipped = Object.entries(sources).filter(([file]) => !/\.test\.tsx?$/.test(file) && !file.startsWith('./dev/'));
  expect(shipped.length).toBeGreaterThan(20);
  const reaching = shipped.filter(([, text]) => /@\/core\/(sdk|services|match|live)/.test(text)).map(([file]) => file);
  expect(reaching).toEqual(['./Sandbox.tsx']);
});

it('the sandbox stays out of the public entry', () => {
  const direct = Object.entries(sources).filter(([, text]) => /from '\.\/Sandbox'/.test(text)).map(([file]) => file);
  expect(direct).toEqual(['./Gallery.tsx']);
  expect(Object.entries(sources).filter(([, text]) => /from '\.\/Gallery'/.test(text))).toEqual([]);
});
