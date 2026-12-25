import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { LIST_COUNTS } from './data/lists-manifest';
import { DICT_COUNTS } from './data/manifest';
import { loadTestDictionary } from './testing';
import { expectedSize } from './version';

// The real word lists are large; a busy machine needs more than the default five seconds.
vi.setConfig({ testTimeout: 60_000 });

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = (name: string): string => fs.readFileSync(path.join(HERE, 'data', name), 'utf8');

/** Runs the scripts' own generators in a plain node process and prints what they would write, as JSON. */
const PRINT = `
  import { generate } from './scripts/build-dict.mjs';
  import { listProblems, manifestText, readLists, wordProblems } from './scripts/lint-lists.mjs';
  import { readData, splitLines } from './scripts/shared.mjs';
  const lists = readLists();
  const problems = [...wordProblems(lists, new Set(splitLines(readData('dict-core.txt')))), ...listProblems(lists)];
  process.stdout.write(JSON.stringify({ files: { ...generate().files, 'lists-manifest.ts': manifestText() }, problems }));
`;

describe('the committed data', () => {
  it('is exactly what the scripts produce', () => {
    const output = execFileSync(process.execPath, ['--input-type=module', '-e', PRINT], {
      cwd: HERE, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
    });
    const { files, problems } = JSON.parse(output) as { files: Record<string, string>; problems: unknown[] };
    expect(problems).toEqual([]);
    expect(Object.keys(files).sort()).toEqual(['dict-5.txt', 'dict-core.txt', 'dict-long.txt', 'lists-manifest.ts', 'manifest.ts']);
    // Compared as booleans: a diff of two 800 KB texts helps nobody. Run the two scripts to refresh.
    for (const [name, text] of Object.entries(files)) expect(text === read(name), `${name} is up to date`).toBe(true);
  });

  it('has the counts the loader checks against', () => {
    for (const scope of ['five', 'core', 'long'] as const) expect(loadTestDictionary(scope).size).toBe(expectedSize(scope));
    expect(DICT_COUNTS[5]).toBe(read('dict-5.txt').split('\n').length - 1);
    for (const [name, count] of Object.entries(LIST_COUNTS)) expect(read(`${name}.txt`).split('\n').length - 1, name).toBe(count);
  });
});

describe('the shipped modules', () => {
  const files = fs.readdirSync(HERE).filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) && !/^(test|e2e-)/.test(name));

  it('import only the core, react, idb-keyval and their own files, and never the test entry', () => {
    expect(files).toContain('index.ts');
    for (const name of files) {
      const text = fs.readFileSync(path.join(HERE, name), 'utf8');
      const sources = [...text.matchAll(/(?:from|import)\s*\(?\s*'([^']+)'/g)].map((match) => match[1]);
      for (const source of sources) {
        expect(source, `${name} imports ${source}`).toMatch(/^(@\/core\/[a-z]+|react|idb-keyval|\.\/[\w./-]+)$/);
        expect(source, `${name} imports ${source}`).not.toMatch(/testing|test-platform|e2e-probe/);
      }
    }
  });
});
