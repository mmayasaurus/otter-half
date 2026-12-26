// Paths and small helpers shared by the two data scripts and the freshness test. Plain Node, no dependencies.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const KIT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA_DIR = path.join(KIT_DIR, 'data');
export const ROOT = path.resolve(KIT_DIR, '../../..');

/** The authored files, in the fixed order LISTS_SHA is computed in. */
export const AUTHORED = [
  'common-4.txt', 'common-5.txt', 'common-6.txt', 'common-7.txt', 'common-8.txt', 'familiar.txt', 'deny.txt', 'extra.txt',
  'quiet.txt',
];

export const dataPath = (name) => path.join(DATA_DIR, name);
export const readData = (name) => fs.readFileSync(dataPath(name), 'utf8');
export const splitLines = (text) => text.split('\n').filter((line) => line !== '');
export const toText = (words) => words.map((word) => `${word}\n`).join('');
export const byCodeUnit = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
export const sortUnique = (words) => [...new Set(words)].sort(byCodeUnit);

export function sha256(...texts) {
  const hash = createHash('sha256');
  for (const text of texts) hash.update(text, 'utf8');
  return hash.digest('hex');
}

/** Write only when the content differs. Returns true when the file changed. */
export function writeIfChanged(file, text) {
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text) return false;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return true;
}
