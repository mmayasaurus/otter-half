#!/usr/bin/env node
// node src/kits/word-puzzle-kit/scripts/build-rings.mjs [--fresh] [--check]
//
// Finds every ring worth shipping from word-kit's lists and writes data/ringPack.ts, plus data/ring-review.tsv
// for a human to read. Words or ring strings in data/ring-veto.txt never reach the pack. A normal run keeps
// every existing ring at its index (daily rings are picked by index), swaps out the ones that no longer pass
// and appends new ones. --fresh forgets the old order: only before the first ship, or with a GEN_VERSION bump.
// --check writes nothing and exits 1 when the committed pack is out of date. Method: README.md, "Ring pack".
import fs from 'node:fs';
import { RING_PACK as OLD_PACK, RING_PACK_LIMITS as OLD_LIMITS } from '../data/ringPack.ts';
import {
  bitCount, candidateSets, compareWords, countRing, failedGate, lettersOf, maskOf, ringString, wordsInSet,
} from '../ringCore.ts';
import { fnv1a } from '../stream.ts';
import { UNASKED } from '../unasked.ts';

const TARGET = 1500;
const HEARTS_PER_SET = 3;
const HEART_SHARE = 0.15;
const WANTED = 30;
/** Relaxed one step at a time until the target is met; the last step is used whatever it yields. */
const STEPS = [
  { name: 'strict', hearts: HEARTS_PER_SET, floor: 20, bonusMax: 150 },
  { name: 'all seven hearts', hearts: 7, floor: 20, bonusMax: 150 },
  { name: 'floor 16', hearts: 7, floor: 16, bonusMax: 150 },
  { name: 'bonus 220', hearts: 7, floor: 16, bonusMax: 220 },
  { name: 'floor 12', hearts: 7, floor: 12, bonusMax: 220 },
];
const CEILING = 45;

const fresh = process.argv.includes('--fresh');
const check = process.argv.includes('--check');
const here = (file) => new URL(`../data/${file}`, import.meta.url);
const wordKit = (file) => new URL(`../../word-kit/data/${file}`, import.meta.url);
const read = (url) => fs.readFileSync(url, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean);

// ── Words ───────────────────────────────────────────────────────────────────────────────────────────────
const base = new Set(read(wordKit('dict-core.txt')));
const denied = new Set(read(wordKit('deny.txt')));
const answers = new Set([4, 5, 6, 7, 8].flatMap((n) => read(wordKit(`common-${n}.txt`)))
  .filter((w) => base.has(w) && !denied.has(w)));
const expected = new Set([...answers, ...read(wordKit('familiar.txt'))]
  .filter((w) => base.has(w) && !denied.has(w) && !UNASKED.has(w)));
const veto = read(here('ring-veto.txt'));
const isRingString = (text) => /^[a-z]{7}$/.test(text) && !base.has(text) && ringString(maskOf(text), text[0]) === text;
const vetoRings = new Set(veto.filter(isRingString));
const vetoWords = new Set(veto.filter((w) => !isRingString(w)));

const byMask = new Map();
for (const word of base) {
  const mask = maskOf(word);
  if (!byMask.has(mask)) byMask.set(mask, []);
  byMask.get(mask).push(word);
}
const words = {
  withMask: (mask) => byMask.get(mask) ?? [],
  isRequired: (w) => expected.has(w),
  isAnswer: (w) => answers.has(w) && !vetoWords.has(w),
  isDenied: (w) => denied.has(w),
};

// ── Every ring that passes the hard gates ───────────────────────────────────────────────────────────────
const WIDE = { required: [0, Infinity], bonusMax: Infinity };
const sets = candidateSets([...answers].filter((w) => w.length >= 7 && !vetoWords.has(w)));
const sound = new Map();
for (const mask of sets) {
  const fits = wordsInSet(words, mask);
  for (const heart of lettersOf(mask)) {
    const ring = ringString(mask, heart);
    const count = countRing(words, fits, mask, heart);
    if (!vetoRings.has(ring) && failedGate(words, count, mask, heart, WIDE) === null) {
      sound.set(ring, { ring, mask, heart, count, off: Math.abs(count.required.length - WANTED) });
    }
  }
}

function chooseRings(step) {
  const limits = { required: [step.floor, CEILING], bonusMax: step.bonusMax };
  const bySet = new Map();
  for (const entry of sound.values()) {
    if (failedGate(words, entry.count, entry.mask, entry.heart, limits) !== null) continue;
    if (!bySet.has(entry.mask)) bySet.set(entry.mask, []);
    bySet.get(entry.mask).push(entry);
  }
  const nearest = (a, b) => a.off - b.off || compareWords(a.heart, b.heart) || compareWords(a.ring, b.ring);
  let chosen = [...bySet.values()].flatMap((list) => list.sort(nearest).slice(0, step.hearts));
  // No single heart letter may take over the pack: thin out the busiest one until the shares are fair.
  for (;;) {
    const hearts = Map.groupBy(chosen, (e) => e.heart);
    const [, busiest] = [...hearts].sort((a, b) => b[1].length - a[1].length || compareWords(a[0], b[0]))[0] ?? [];
    if (!busiest || busiest.length <= Math.max(1, Math.floor(chosen.length * HEART_SHARE))) return { limits, chosen };
    const worst = busiest.sort(nearest)[busiest.length - 1];
    chosen = chosen.filter((e) => e !== worst);
  }
}

// The limits steer generateRing too, so once a pack has shipped they stay as they are.
const extending = !fresh && OLD_PACK.length > 0;
const steps = extending
  ? [{ name: 'shipped limits', hearts: 7, floor: OLD_LIMITS.required[0], bonusMax: OLD_LIMITS.bonusMax }]
  : STEPS;
let picked;
let step;
for (step of steps) {
  picked = chooseRings(step);
  console.log(`${step.name.padEnd(18)} ${picked.chosen.length} rings`);
  if (picked.chosen.length >= TARGET) break;
}
const { limits, chosen } = picked;

// ── Order ───────────────────────────────────────────────────────────────────────────────────────────────
const queue = chosen.map((e) => e.ring).sort((a, b) => fnv1a(a) - fnv1a(b) || compareWords(a, b));
let pack = queue;
if (extending) {
  const passes = (ring) => {
    const entry = sound.get(ring);
    return entry !== undefined && failedGate(words, entry.count, entry.mask, entry.heart, limits) === null;
  };
  const old = new Set(OLD_PACK);
  const spare = queue.filter((ring) => !old.has(ring));
  pack = [...OLD_PACK];
  let swapped = 0;
  for (let i = 0; i < pack.length; i++) {
    if (passes(pack[i])) continue;
    swapped++;
    while (spare.length === 0 && pack.length > i + 1 && !passes(pack[pack.length - 1])) {
      pack.pop();
      swapped++;
    }
    // With nothing new to put in the gap, the last ring moves there: every other index stays put.
    const next = spare.shift() ?? pack.pop();
    if (i < pack.length) pack[i] = next;
  }
  pack.push(...spare);
  console.log(`kept ${OLD_PACK.length - swapped} rings in place, swapped ${swapped}, pack was ${OLD_PACK.length}`);
}

// ── Output ──────────────────────────────────────────────────────────────────────────────────────────────
const chunks = [];
for (let i = 0; i < pack.length; i += 13) chunks.push(pack.slice(i, i + 13).join(' '));
const source = `// Written by scripts/build-rings.mjs from word-kit's lists. Do not edit by hand.

/** The count limits every ring below was chosen with. */
export const RING_PACK_LIMITS: Readonly<{ required: readonly [number, number]; bonusMax: number }> = {
  required: [${limits.required.join(', ')}], bonusMax: ${limits.bonusMax},
};

/** Answers a reviewer did not want as the only full bloom of a ring (data/ring-veto.txt). */
export const RING_VETO: readonly string[] = '${[...vetoWords].sort(compareWords).join(' ')}'.split(' ');

/** Reviewed rings, heart first, petals a to z. Daily rings are picked by index: the order must not change. */
export const RING_PACK: readonly string[] = \`
${chunks.join('\n')}
\`.trim().split(/\\s+/);
`;
const review = [['ring', 'required', 'bonus', 'blooms', 'samples'].join('\t'), ...pack.map((ring) => {
  const { count } = sound.get(ring);
  const every = Math.max(1, Math.floor(count.required.length / 5));
  const samples = count.required.filter((_, i) => i % every === 0).slice(0, 5);
  const blooms = count.blooms.filter((w) => expected.has(w));
  return [ring, count.required.length, count.bonus.length, blooms.join(' '), samples.join(' ')].join('\t');
})].join('\n');

if (check) {
  const same = fs.readFileSync(here('ringPack.ts'), 'utf8') === source;
  console.log(same ? 'pack is up to date' : 'pack is OUT OF DATE: run build-rings.mjs');
  process.exit(same ? 0 : 1);
}
fs.writeFileSync(here('ringPack.ts'), source);
fs.writeFileSync(here('ring-review.tsv'), `${review}\n`);
const hearts = Map.groupBy(pack, (ring) => ring[0]);
console.log(`${sets.length} letter sets, ${sound.size} sound rings, ${pack.length} in the pack (${step.name})`);
console.log([...hearts].sort((a, b) => b[1].length - a[1].length).map(([h, l]) => `${h} ${l.length}`).join(' · '));
console.log(`distinct sets in pack: ${new Set(pack.map(maskOf)).size}; every set has seven letters: ${pack.every((r) => bitCount(maskOf(r)) === 7)}`);
