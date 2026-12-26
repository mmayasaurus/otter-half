/// <reference types="node" />
// For unit tests only (node): a real dictionary without fetch, and tiny fixture dictionaries.
// Nothing that ships to the browser may import this file.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEXICON_WORD, createDictionary } from './dictionary';
import type { DictScope, Dictionary, LexiconView } from './types';
import { DICT_VERSION } from './version';

const DATA = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data');
const read = (name: string): string => fs.readFileSync(path.join(DATA, name), 'utf8');
const BASE: Readonly<Record<DictScope, string[]>> = {
  five: ['dict-5.txt'],
  core: ['dict-core.txt'],
  long: ['dict-core.txt', 'dict-long.txt'],
};
const cache = new Map<DictScope, Dictionary>();

/** The real, committed dictionary. Synchronous and cached per scope; its lexicon is empty. */
export function loadTestDictionary(scope: DictScope = 'core'): Dictionary {
  let dict = cache.get(scope);
  if (!dict) {
    dict = createDictionary({
      scope,
      version: DICT_VERSION,
      base: BASE[scope].map(read),
      common: [4, 5, 6, 7, 8].map((n) => read(`common-${n}.txt`)).join('\n'),
      familiar: read('familiar.txt'),
      deny: read('deny.txt'),
      extra: `${read('extra.txt')}\n${read('quiet.txt')}`,
    });
    cache.set(scope, dict);
  }
  return dict;
}

const text = (words: string[] = []): string => [...new Set(words)].sort().join('\n');

/** A tiny fixture. `extra` words become playable too, like the real extras. */
export function makeTestDictionary(lists: {
  words: string[];
  common?: string[];
  familiar?: string[];
  deny?: string[];
  extra?: string[];
  vouched?: string[];
  scope?: DictScope;
}): Dictionary {
  const vouched = new Set(lists.vouched);
  const lexicon: LexiconView = {
    isVouched: (word) => vouched.has(word),
    stateOf: (word) => (vouched.has(word) ? 'vouched' : undefined),
    canAsk: (word) => LEXICON_WORD.test(word) && !vouched.has(word),
  };
  return createDictionary({
    scope: lists.scope ?? 'core',
    version: 'wk-test',
    base: text([...lists.words, ...(lists.extra ?? [])]),
    common: text(lists.common),
    familiar: text(lists.familiar),
    deny: text(lists.deny),
    extra: text(lists.extra),
    lexicon,
  });
}
