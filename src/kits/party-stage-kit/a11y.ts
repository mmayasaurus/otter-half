// Accessibility text: what a screen reader hears at the reveal, on a book page and near the end of a timer.
import { isValidElement } from 'react';
import type { ReactNode } from 'react';
import { DEFAULT_LABELS } from './labels';
import { countdownCrossed } from './logic';
import type { BookPage, StageLabels, Verdict, Who } from './types';

function clean(s: string | null | undefined, max = 200): string {
  const flat = (s ?? '').replace(/\s+/g, ' ').trim();
  const points = Array.from(flat);
  return points.length > max ? `${points.slice(0, max).join('')}…` : flat;
}

function sentence(s: string): string {
  return /[.!?…]$/.test(s) ? s : `${s}.`;
}

/** Flattens string and number children of host elements. Function components are not called (they yield ''). */
export function nodeText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string') return node;
  if (typeof node === 'number' || typeof node === 'bigint') return String(node);
  if (Array.isArray(node)) return node.map(nodeText).filter((s) => s !== '').join(' ');
  if (isValidElement(node)) {
    const type = node.type as unknown;
    const isFragment = typeof type === 'symbol' && String(type) === 'Symbol(react.fragment)';
    if (typeof type === 'string' || isFragment) {
      return nodeText((node.props as { children?: ReactNode }).children);
    }
    return '';
  }
  if (typeof node === 'object' && Symbol.iterator in (node as object)) {
    return nodeText(Array.from(node as Iterable<ReactNode>));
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
  for (const h of page.highlights ?? []) {
    if (!h || typeof h.word !== 'string' || h.word.trim() === '' || !h.by) continue;
    const g = groups.get(h.by.id) ?? { who: h.by, words: [] };
    g.words.push(h.word.trim());
    groups.set(h.by.id, g);
  }
  for (const g of groups.values()) parts.push(labels.book.wordsFrom(g.who.name, g.words));
  return parts.map(sentence).join(' ');
}

/** Announces 30, 10 and 5 seconds when `ms` crosses them downward; the smallest when several; else null. */
export function countdownAnnouncement(prevMs: number, ms: number, labels: StageLabels = DEFAULT_LABELS): string | null {
  const crossed = countdownCrossed(prevMs, ms);
  return crossed === null ? null : labels.countdown(crossed);
}
