// The repository-wide copy lint: every strings.ts and strings.spicy.ts under src/, one test per module.
// Yours only:  ./node_modules/.bin/vitest run src/kits/meta-voice/copy.lint.test.ts -t src/features/<id>/
import { describe, expect, it } from 'vitest';
import { lintStrings } from './lint/lintStrings';
import type { CopyAllow } from './types';

interface StringsModule {
  STRINGS?: Record<string, string>;
  COPY_ALLOW?: CopyAllow;
}

// Loaded one by one, so a module that does not import reports on itself and not on everyone.
const modules = import.meta.glob<StringsModule>('/src/**/strings{,.spicy}.ts');

/** Each case imports a module's file, and what it pulls in; on a busy machine the first can pass vitest's 5 seconds. */
const LOAD_MS = 30_000;

describe('copy lint', () => {
  it('finds the strings files', () => expect(Object.keys(modules).length).toBeGreaterThan(0));

  it.each(Object.keys(modules).sort())('%s', async (path) => {
    const { STRINGS, COPY_ALLOW } = await modules[path]!();
    expect(STRINGS, `${path} must export a flat STRINGS record`).toBeTypeOf('object');
    const module = path.replace(/^\/src\/(features|kits|core)\//, '').replace(/\/strings(\.spicy)?\.ts$/, '$1');
    const problems = lintStrings(STRINGS!, COPY_ALLOW).map((problem) => `${module} › ${problem}`);
    // One printable line per problem, once; toEqual([]) would print the whole list a second time as a diff.
    if (problems.length > 0) expect.fail(`${problems.length} to fix\n${problems.join('\n')}\n`);
  }, LOAD_MS);
});
