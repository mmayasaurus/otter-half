import { describe, expect, it } from 'vitest';

const sources = import.meta.glob<string>(['./**/*.{ts,tsx,mjs,html}', '!./source.test.ts'], { query: '?raw', import: 'default', eager: true });

describe('the kit keeps its hands off randomness, clocks and raw devices', () => {
  it('looks at every source file', () => {
    expect(Object.keys(sources)).toContain('./DiceTray.tsx');
    expect(Object.keys(sources)).toContain('./dev/bench.tsx');
    expect(sources['./DiceTray.tsx']).toContain('export function DiceTray');
  });

  it.each(Object.entries(sources))('%s', (_, text) => {
    expect(text).not.toMatch(/Math\s*\.\s*random|Date\s*\.\s*now|AudioContext|navigator\s*\.\s*vibrate/);
  });
});
