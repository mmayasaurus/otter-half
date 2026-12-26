// Titles, pools and which way of deciding fits how many options (spec 4.1, 4.2).
import { OPTIONS_MAX, TITLE_MAX, type OpenMode, type OptId, type Option, type Tool } from '../types';

const collapse = (s: string): string => s.replace(/\s+/gu, ' ').trim();
/** Cut between whole characters, never through an emoji. */
const cut = (s: string, max: number): string => {
  if (s.length <= max) return s;
  let out = '';
  for (const { segment } of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)) {
    if (out.length + segment.length > max) break;
    out += segment;
  }
  return out.trimEnd();
};
export const cleanTitle = (s: string, max = TITLE_MAX): string => cut(collapse(s), max);

/** Case, accents, punctuation and spacing do not make two options. Empty for a title of only emoji or symbols. */
export const norm = (title: string): string =>
  collapse(title.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}\s]/gu, ''));

/** What two titles are compared by: `norm`, or the raw text when nothing is left of it. */
export const titleKey = (title: string): string => norm(title) || `=${collapse(title)}`;

/** "tacos, soup\ntoast" → three clean titles. Empty pieces and repeats inside the text are dropped. */
export function splitTitles(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const piece of text.split(/[,\n\r;]+/u)) {
    const title = cleanTitle(piece);
    if (!title || seen.has(titleKey(title))) continue;
    seen.add(titleKey(title));
    out.push(title);
  }
  return out;
}

/** The new titles to add to a pool, and whether something was in there already. */
export function addTitles(pool: readonly { title: string }[], text: string): { added: string[]; repeats: number } {
  const known = new Set(pool.map((c) => titleKey(c.title)));
  const titles = splitTitles(text);
  const added = titles.filter((t) => !known.has(titleKey(t)));
  return { added, repeats: titles.length - added.length };
}

export const optId = (index: number): OptId => `o${String(index + 1).padStart(2, '0')}`;

/** Options as a pick stores them: fixed ids in chip order, one per title, at most 16. */
export function numberOptions(options: readonly Option[], max = OPTIONS_MAX): { options: Record<OptId, Option>; order: OptId[] } {
  const seen = new Set<string>();
  const out: Record<OptId, Option> = {};
  const order: OptId[] = [];
  for (const o of options) {
    const title = cleanTitle(o.title);
    if (!title || seen.has(titleKey(title)) || order.length >= max) continue;
    seen.add(titleKey(title));
    const id = optId(order.length);
    out[id] = { title, ...(o.emoji ? { emoji: o.emoji } : {}), ...(o.hint ? { hint: o.hint } : {}), ...(o.src ? { src: o.src } : {}) };
    order.push(id);
  }
  return { options: out, order };
}

export const MODE_RANGE: Record<OpenMode, readonly [number, number]> = { swipe: [3, 16], strike: [3, 5], tide: [2, 12] };
export const TOOL_RANGE: Record<Tool, readonly [number, number]> = { coin: [2, 2], wheel: [2, 12], clams: [3, 5] };
const within = (n: number, [lo, hi]: readonly [number, number]): boolean => n >= lo && n <= hi;

export function fits(mode: OpenMode, n: number, paired: boolean, theyList = false): boolean {
  if (mode === 'tide') return within(n, MODE_RANGE.tide);
  if (!paired) return false;
  return mode === 'strike' ? theyList || within(n, MODE_RANGE.strike) : within(n, MODE_RANGE.swipe);
}
export const toolFits = (tool: Tool, n: number): boolean => within(n, TOOL_RANGE[tool]);

/** What the count is, and the fix. `trimTo` is set when there are too many. */
export function need(range: readonly [number, number], n: number): { line: string; trimTo?: number } | null {
  if (within(n, range)) return null;
  const [lo, hi] = range;
  const wants = lo === hi ? `Needs exactly ${lo}` : `Needs ${lo} to ${hi}`;
  return { line: `${wants}. You have ${n}.`, ...(n > hi ? { trimTo: hi } : {}) };
}

export const isOpenMode = (m: string | undefined): m is OpenMode => m === 'swipe' || m === 'strike' || m === 'tide';

export function defaultMode(n: number, wanted: string | undefined, paired: boolean): OpenMode {
  if (isOpenMode(wanted) && fits(wanted, n, paired)) return wanted;
  if (!paired || n === 2) return 'tide';
  return 'swipe';
}
export const defaultTool = (n: number): Tool => (n === 2 ? 'coin' : n >= 3 && n <= 5 ? 'clams' : 'wheel');
