#!/usr/bin/env node
// node src/kits/word-kit/scripts/lint-lists.mjs [--fix]
//
// Checks the authored lists against the hygiene rules (README, "Authoring the lists") and the committed
// dictionary files. Exits non-zero on any violation. With --fix it tidies the files, drops words that fail a
// rule and writes them with reasons to .tmp/word-kit/rejected.txt. Always prints counts, and writes
// data/lists-manifest.ts when the lists are clean.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { AUTHORED, ROOT, dataPath, readData, sha256, sortUnique, splitLines, toText, writeIfChanged } from './shared.mjs';

export const COMMON_LENGTHS = [4, 5, 6, 7, 8];
export const COMMON_LIMITS = {
  4: { floor: 500, target: 600 }, 5: { floor: 1200, target: 1500 }, 6: { floor: 1200, target: 1500 },
  7: { floor: 900, target: 1200 }, 8: { floor: 600, target: 800 },
};
/** Floors and targets of familiar.txt: 3, 4, 5 and 6 to 8 letters. */
export const FAMILIAR_LIMITS = [
  { min: 3, max: 3, floor: 350, target: 500 }, { min: 4, max: 4, floor: 600, target: 900 },
  { min: 5, max: 5, floor: 600, target: 1200 }, { min: 6, max: 8, floor: 300, target: 1300 },
];
export const DENY_RANGE = [150, 400];
export const EXTRA_RANGE = [40, 120];
export const QUIET_RANGE = [40, 400];
export const MAX_PLURAL_SHARE = 0.04;
export const MIN_BLOOMS = 250;
/** Words with a US/UK twin: valid plays, never answers. */
export const TWINS = new Set([
  'color', 'colour', 'favor', 'favour', 'honor', 'honour', 'humor', 'humour', 'labor', 'labour', 'gray', 'grey',
  'center', 'centre', 'theater', 'theatre', 'meter', 'metre', 'fiber', 'fibre', 'realize', 'realise', 'organize',
  'organise', 'traveled', 'travelled', 'jewelry', 'jewellery', 'defense', 'defence', 'license', 'licence',
  'cosy', 'cozy', 'chili', 'chilli', 'plow', 'plough', 'rumor', 'rumour', 'savor', 'savour', 'savory', 'savoury',
  'valor', 'valour', 'vapor', 'vapour', 'vigor', 'vigour', 'candor', 'candour', 'enroll', 'enrol', 'fulfill',
  'fulfil', 'flavor', 'flavour', 'harbor', 'harbour', 'fervor', 'fervour', 'luster', 'lustre', 'omelet',
  'omelette', 'pajama', 'pyjama', 'parlor', 'parlour', 'yogurt', 'yoghurt', 'lovable', 'loveable', 'caliber',
  'calibre', 'catalog', 'catalogue', 'dialog', 'dialogue', 'distill', 'distil', 'instill', 'instil', 'laborer',
  'labourer', 'sizable', 'sizeable', 'skeptic', 'sceptic', 'aluminum', 'aluminium', 'colorful', 'colourful',
  'coziness', 'cosiness', 'energize', 'energise', 'itemize', 'itemise', 'maximize', 'maximise', 'utilize',
  'utilise', 'utilized', 'utilised', 'favorite', 'favourite', 'jeweler', 'jeweller', 'judgment', 'judgement',
  'mustache', 'moustache', 'neighbor', 'neighbour', 'pretense', 'pretence', 'splendor', 'splendour', 'traveler',
  'traveller', 'veranda', 'verandah', 'yodeling', 'yodelling', 'airplane', 'aeroplane', 'tepee', 'teepee',
  'mold', 'mould', 'molt', 'moult', 'armor', 'armour', 'odor', 'odour', 'clamor', 'clamour', 'offense',
  'offence', 'draft', 'draught', 'donut', 'doughnut', 'program', 'programme', 'curb', 'kerb', 'tire', 'tyre',
  'somber', 'sombre', 'saber', 'sabre', 'specter', 'spectre', 'scepter', 'sceptre', 'meager', 'meagre', 'sulfur',
  'sulphur', 'liter', 'litre', 'woolen', 'woollen', 'woolens', 'woollens', 'analyze', 'analyse', 'behavior',
  'behaviour', 'savior', 'saviour', 'mollusk', 'mollusc', 'whiskey', 'whisky', 'snowplow', 'snowplough',
  'hiccup', 'hiccough', 'artifact', 'artefact', 'modeling', 'modelling', 'paralyze', 'paralyse', 'recognize',
  'recognise', 'criticize', 'criticise', 'civilize', 'civilise', 'memorize', 'memorise', 'idolized', 'idolised', 'disk', 'disc', 'glamour',
  'glamor', 'epilogue', 'epilog', 'prologue', 'prolog', 'practice', 'practise', 'install', 'instal', 'barbecue',
  'barbeque',
]);

export const endsInSingleS = (word) => /s$/.test(word) && !/(ss|us|is)$/.test(word);
export const isBloom = (word) => word.length === 7 && !word.includes('s') && new Set(word).size === 7;

/** The common word this one is a regular plural of, or null. */
export function pluralOf(word, common) {
  if (!word.endsWith('s') || word.endsWith('ss')) return null;
  const bare = word.slice(0, -1);
  if (common.has(bare)) return bare;
  const es = word.slice(0, -2);
  if (word.endsWith('es') && /(s|x|z|ch|sh)$/.test(es) && common.has(es)) return es;
  const y = `${word.slice(0, -3)}y`;
  return word.endsWith('ies') && common.has(y) ? y : null;
}

/** Every rule a word breaks by itself: [{ list, word, reason }]. `lists` maps file name → words. */
export function wordProblems(lists, core) {
  const problems = [];
  const deny = new Set(lists['deny.txt']);
  const common = new Set(COMMON_LENGTHS.flatMap((n) => lists[`common-${n}.txt`]));
  const familiar = new Set(lists['familiar.txt']);
  const bad = (list, word, reason) => problems.push({ list, word, reason });
  for (const [list, words] of Object.entries(lists)) {
    for (const word of words) if (!/^[a-z]+$/.test(word)) bad(list, word, 'not lowercase a-z');
  }
  for (const n of COMMON_LENGTHS) {
    const list = `common-${n}.txt`;
    for (const word of lists[list]) {
      const singular = pluralOf(word, common);
      if (word.length !== n) bad(list, word, `not ${n} letters`);
      else if (!core.has(word)) bad(list, word, 'not in the dictionary');
      else if (deny.has(word)) bad(list, word, 'on the deny list');
      else if (TWINS.has(word)) bad(list, word, 'has a US/UK spelling twin');
      else if (singular) bad(list, word, `plural of ${singular}`);
    }
  }
  for (const word of familiar) {
    if (word.length < 3 || word.length > 8) bad('familiar.txt', word, 'not 3 to 8 letters');
    else if (!core.has(word)) bad('familiar.txt', word, 'not in the dictionary');
    else if (deny.has(word)) bad('familiar.txt', word, 'on the deny list');
    else if (common.has(word)) bad('familiar.txt', word, 'already an answer');
  }
  for (const word of deny) if (word.length < 3 || word.length > 8) bad('deny.txt', word, 'not 3 to 8 letters');
  for (const word of lists['extra.txt']) {
    if (deny.has(word)) bad('extra.txt', word, 'on the deny list');
    if (common.has(word) || familiar.has(word)) bad('extra.txt', word, 'extras are never answers or familiar');
  }
  for (const word of lists['quiet.txt']) {
    if (!core.has(word)) bad('quiet.txt', word, 'not in the dictionary');
    else if (deny.has(word)) bad('quiet.txt', word, 'on the deny list');
    else if (common.has(word) || familiar.has(word)) bad('quiet.txt', word, 'quiet words are never answers or familiar');
  }
  return problems;
}

/** Counts, floors and shares: problems of a list as a whole. */
export function listProblems(lists) {
  const problems = [];
  const within = (list, count, [min, max]) => {
    if (count < min || count > max) problems.push(`${list}: ${count} entries, expected ${min} to ${max}`);
  };
  for (const n of COMMON_LENGTHS) {
    const words = lists[`common-${n}.txt`];
    if (words.length < COMMON_LIMITS[n].floor) problems.push(`common-${n}.txt: ${words.length} words, floor ${COMMON_LIMITS[n].floor}`);
    const share = words.filter(endsInSingleS).length / Math.max(1, words.length);
    if (share > MAX_PLURAL_SHARE) problems.push(`common-${n}.txt: ${(share * 100).toFixed(1)}% end in a single s`);
  }
  for (const { min, max, floor } of FAMILIAR_LIMITS) {
    const count = lists['familiar.txt'].filter((w) => w.length >= min && w.length <= max).length;
    if (count < floor) problems.push(`familiar.txt: ${count} words of ${min} to ${max} letters, floor ${floor}`);
  }
  within('deny.txt', lists['deny.txt'].length, DENY_RANGE);
  within('extra.txt', lists['extra.txt'].length, EXTRA_RANGE);
  within('quiet.txt', lists['quiet.txt'].length, QUIET_RANGE);
  const blooms = lists['common-7.txt'].filter(isBloom).length;
  if (blooms < MIN_BLOOMS) problems.push(`common-7.txt: ${blooms} words with seven different letters and no s, floor ${MIN_BLOOMS}`);
  return problems;
}

export const readLists = () => Object.fromEntries(AUTHORED.map((name) => [name, splitLines(readData(name))]));

export function manifestText() {
  const counts = AUTHORED.map((name) => `  '${name.replace('.txt', '')}': ${splitLines(readData(name)).length},`);
  return [
    '// Generated by scripts/lint-lists.mjs. Do not edit by hand.',
    '/** SHA-256 of the authored files, concatenated in the order of LIST_COUNTS. */',
    `export const LISTS_SHA = '${sha256(...AUTHORED.map(readData))}';`,
    'export const LIST_COUNTS: Readonly<Record<string, number>> = {',
    ...counts,
    '};',
    '',
  ].join('\n');
}

function fix(core) {
  const lists = Object.fromEntries(
    Object.entries(readLists()).map(([name, words]) => [name, sortUnique(words.map((w) => w.trim().toLowerCase()).filter(Boolean))]),
  );
  const rejected = wordProblems(lists, core);
  for (const { list, word } of rejected) lists[list] = lists[list].filter((w) => w !== word);
  for (const [name, words] of Object.entries(lists)) writeIfChanged(dataPath(name), toText(words));
  const file = path.join(ROOT, '.tmp/word-kit/rejected.txt');
  writeIfChanged(file, rejected.map((r) => `${r.list}\t${r.word}\t${r.reason}\n`).join('') || '\n');
  console.log(`--fix: ${rejected.length} words removed, listed in ${path.relative(ROOT, file)}`);
}

function main() {
  const core = new Set(splitLines(readData('dict-core.txt')));
  if (process.argv.includes('--fix')) fix(core);
  const lists = readLists();
  const problems = [...wordProblems(lists, core).map((p) => `${p.list}: "${p.word}" ${p.reason}`), ...listProblems(lists)];
  for (const name of AUTHORED) {
    if (readData(name) !== toText(sortUnique(lists[name]))) problems.push(`${name}: not sorted, unique and newline-terminated (run with --fix)`);
  }

  const row = (name, words, floor, target) => {
    const share = (words.filter(endsInSingleS).length / Math.max(1, words.length)) * 100;
    console.log(`${name.padEnd(18)} ${String(words.length).padStart(5)}   floor ${String(floor).padStart(5)}   target ${String(target).padStart(5)}   ends in s ${share.toFixed(1)}%`);
  };
  for (const n of COMMON_LENGTHS) row(`common-${n}`, lists[`common-${n}.txt`], COMMON_LIMITS[n].floor, COMMON_LIMITS[n].target);
  for (const { min, max, floor, target } of FAMILIAR_LIMITS) {
    row(`familiar ${min === max ? min : `${min}-${max}`}`, lists['familiar.txt'].filter((w) => w.length >= min && w.length <= max), floor, target);
  }
  row('deny', lists['deny.txt'], ...DENY_RANGE);
  row('extra', lists['extra.txt'], ...EXTRA_RANGE);
  row('quiet', lists['quiet.txt'], ...QUIET_RANGE);
  console.log(`common-7 full blooms (seven different letters, no s): ${lists['common-7.txt'].filter(isBloom).length}, floor ${MIN_BLOOMS}`);

  if (problems.length) {
    console.error(`\n${problems.length} problems:\n${problems.slice(0, 60).map((p) => `  ${p}`).join('\n')}`);
    process.exit(1);
  }
  const changed = writeIfChanged(dataPath('lists-manifest.ts'), manifestText());
  console.log(`lists are clean, lists-manifest.ts ${changed ? 'written' : 'unchanged'}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
