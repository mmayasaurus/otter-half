// Accessibility text: what a screen reader hears at the reveal, on a book page and near the end of a timer.
import { isValidElement } from 'react';
import type { ReactNode } from 'react';
import { DEFAULT_LABELS } from './labels';
import { countdownCrossed, segmentHighlights } from './logic';
import type { BookPage, StageLabels, Verdict, Who } from './types';

function clean(s: string | null | undefined, max = 200): string {
  const flat = (s ?? '').replace(/\s+/g, ' ').trim();
  const points = Array.from(flat);
  return points.length > max ? `${points.slice(0, max).join('')}…` : flat;
}

function sentence(s: string): string {
  return /[.!?…]$/.test(s) ? s : `${s}.`;
}

/** Elements that sit inside a sentence. Everything else starts a new one, so its text is set apart with spaces. */
const INLINE = new Set(['a', 'abbr', 'b', 'bdi', 'cite', 'code', 'del', 'em', 'i', 'ins', 'mark', 'q', 's', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'wbr']);
const BLOCK_CLASS = /(?:^|\s)(?:block|flex|grid)(?:\s|$)/;

/** The text a reader sees: string and number children of host elements, joined as the page would show them.
 *  Function components are not called (they yield ''). */
export function nodeText(node: ReactNode): string {
  return rawText(node).replace(/\s+/g, ' ').trim();
}

function rawText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string') return node;
  if (typeof node === 'number' || typeof node === 'bigint') return String(node);
  if (Array.isArray(node)) return node.map(rawText).join('');
  if (isValidElement(node)) {
    const type = node.type as unknown;
    const isFragment = typeof type === 'symbol' && String(type) === 'Symbol(react.fragment)';
    if (typeof type === 'string' || isFragment) {
      const { children, className } = node.props as { children?: ReactNode; className?: unknown };
      const inner = rawText(children);
      const inline = isFragment || (INLINE.has(type as string) && !BLOCK_CLASS.test(String(className ?? '')));
      return inline ? inner : ` ${inner} `;
    }
    return '';
  }
  if (typeof node === 'object' && Symbol.iterator in (node as object)) {
    return rawText(Array.from(node as Iterable<ReactNode>));
  }
  return '';
}

/** The sentence announced at the pop: caption, both names with their answers, then the verdict. */
export function revealAnnouncement(i: {
  me: Who; partner: Who;
  answers?: { me: string | null; partner: string | null };
  leftText?: string; rightText?: string;
  verdict?: Verdict; caption?: string;
}, labels: StageLabels = DEFAULT_LABELS): string {
  const textFor = (key: 'me' | 'partner', fallback: string | undefined): string => {
    if (i.answers) {
      const a = i.answers[key];
      if (a === null) return labels.reveal.skipped;
      if (clean(a) !== '') return clean(a);
    }
    if (clean(fallback) !== '') return clean(fallback);
    return labels.reveal.shown;
  };
  const verdict = i.verdict === 'twin' || i.verdict === 'split' || i.verdict === 'discovery'
    ? labels.reveal.verdict[i.verdict] : '';
  return [
    clean(i.caption),
    `${clean(i.me.name)}: ${textFor('me', i.leftText)}`,
    `${clean(i.partner.name)}: ${textFor('partner', i.rightText)}`,
    verdict,
  ].filter((s) => s !== '').map(sentence).join(' ');
}

/** `Page 2 of 4. Written by Sam. <text> Words from Alex: lighthouse, soggy.` */
export function pageAnnouncement(page: BookPage, index: number, total: number,
  labels: StageLabels = DEFAULT_LABELS): string {
  const parts: string[] = [labels.book.page(index + 1, total)];
  if (page.by) parts.push(labels.book.by(page.by.name));
  const text = (page.text ?? '').replace(/\s+/g, ' ').trim();
  if (text !== '') parts.push(text);
  const groups = new Map<string, { who: Who; words: string[] }>();
  // Only what is marked on the page: a highlight whose word is not in the text shows nothing and is not credited.
  for (const s of segmentHighlights(page.text ?? '', page.highlights)) {
    if (!s.by) continue;
    const g = groups.get(s.by.id) ?? { who: s.by, words: [] };
    g.words.push(s.text.trim());
    groups.set(s.by.id, g);
  }
  for (const g of groups.values()) parts.push(labels.book.wordsFrom(g.who.name, g.words));
  return parts.map(sentence).join(' ');
}

/** Announces 30, 10 and 5 seconds when `ms` crosses them downward; the smallest when several; else null. */
export function countdownAnnouncement(prevMs: number, ms: number, labels: StageLabels = DEFAULT_LABELS): string | null {
  const crossed = countdownCrossed(prevMs, ms);
  return crossed === null ? null : labels.countdown(crossed);
}
