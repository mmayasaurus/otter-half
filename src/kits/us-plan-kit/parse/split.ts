// Splitting one typed or pasted block into separate things to add. Pure.
import { WEEKDAY_FULL, WEEKDAY_SHORT } from './lexicon';

const MAX_PIECES = 100;
// One leading list marker: a bullet or dash, a checkbox (optionally after a dash), or "1." / "12)".
const MARKER = /^\s*(?:(?:[-–—]\s+)?(?:\[[ xX]\]|[☐☑])\s*|[-*–—](?=\s|$)\s*|•\s*|\d{1,3}[.)](?=\s)\s*)/u;

function isWeekdayWord(word: string): boolean {
  const w = word.toLowerCase();
  return w in WEEKDAY_SHORT || w in WEEKDAY_FULL;
}

function wordBefore(line: string, i: number): string {
  const m = /([^\s,;]+)\s*$/.exec(line.slice(0, i));
  return m ? m[1] : '';
}

function wordAfter(line: string, i: number): string {
  const m = /^\s*([^\s,;]+)/.exec(line.slice(i + 1));
  return m ? m[1] : '';
}

/** Which characters sit inside a pair of brackets. One without its partner ("eggs :(") is ordinary text. */
function bracketed(line: string): boolean[] {
  const inside = new Array<boolean>(line.length).fill(false);
  const open: number[] = [];
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '(') open.push(i);
    else if (line[i] === ')') {
      const from = open.pop();
      if (from !== undefined && !inside[from]) inside.fill(true, from, i);
    }
  }
  return inside;
}

function splitLine(line: string): string[] {
  const out: string[] = [];
  const inside = bracketed(line);
  let from = 0;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if ((ch === ',' || ch === ';') && !inside[i]) {
      if (/\d/.test(line[i - 1] ?? '') && /\d/.test(line[i + 1] ?? '')) continue;
      if (isWeekdayWord(wordBefore(line, i)) && isWeekdayWord(wordAfter(line, i))) continue;
      out.push(line.slice(from, i));
      from = i + 1;
    }
  }
  out.push(line.slice(from));
  return out;
}

/**
 * 'milk, eggs; bread' → three pieces; a pasted block gives one piece per line with list markers removed.
 * Commas inside numbers, parentheses and weekday lists never split. At most 100 pieces come back.
 */
export function splitQuickAdd(input: string, opts: { commas?: boolean } = {}): string[] {
  const commas = opts.commas ?? true;
  const pieces: string[] = [];
  const lines = String(input).replace(/\r\n?/g, '\n').split(/[\n\t]/);
  for (const rawLine of lines) {
    const line = rawLine.replace(MARKER, '');
    for (const part of commas ? splitLine(line) : [line]) {
      const piece = part.trim();
      if (piece !== '') pieces.push(piece);
      if (pieces.length === MAX_PIECES) return pieces;
    }
  }
  return pieces;
}

/** Internal: how many pieces the block holds before the 100 cap (the bar uses it for the "big haul" toast). */
export function countQuickAdd(input: string, opts: { commas?: boolean } = {}): number {
  const commas = opts.commas ?? true;
  let n = 0;
  for (const rawLine of String(input).replace(/\r\n?/g, '\n').split(/[\n\t]/)) {
    const line = rawLine.replace(MARKER, '');
    for (const part of commas ? splitLine(line) : [line]) if (part.trim() !== '') n++;
  }
  return n;
}
