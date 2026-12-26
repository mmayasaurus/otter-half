// Turning what somebody typed into a page, and reading it back. Pure.
import { LIMITS } from '../types';
import type { LocalDay, Page, PageRow, Prompt } from '../types';
import type { Answered } from './pick';

export interface Draft { title: string; lines: string[]; more: string; tags: string[] }
export const emptyDraft = (lines = 0): Draft => ({ title: '', lines: Array.from({ length: lines }, () => ''), more: '', tags: [] });
/** At least one field holds something: that is a finished page. A title alone counts too. */
export const hasText = (d: Pick<Draft, 'title' | 'lines' | 'more'>): boolean => Boolean(d.title.trim() || d.more.trim() || d.lines.some((l) => l.trim()));

export function cleanTag(raw: string): string {
  return [...raw.toLowerCase().replace(/\s+/g, ' ').trim()].slice(0, LIMITS.tag).join('').trim();
}
export const cleanTags = (tags: readonly string[]): string[] => [...new Set(tags.map(cleanTag).filter(Boolean))].slice(0, LIMITS.tags);

const clip = (s: string, n: number): string => s.trim().slice(0, n);
const oneLine = (s: string): string => s.replace(/\s*\n+\s*/g, ' ');

/** The text fields of a page; empty ones are dropped. An empty line between two filled ones keeps its place. */
function textOf(kind: Page['kind'], d: Draft): Pick<Page, 'lines' | 'title' | 'body'> {
  const lines = d.lines.map((l) => clip(oneLine(l), kind === 'one' ? LIMITS.one : LIMITS.line));
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  const title = clip(oneLine(d.title), LIMITS.title);
  const body = clip(d.more, kind === 'free' ? LIMITS.body : LIMITS.more);
  return { ...(lines.length ? { lines } : {}), ...(title ? { title } : {}), ...(body ? { body } : {}) };
}
export function buildPage(i: { kind: 'prompt' | 'free' | 'one'; draft: Draft; prompt?: Prompt; day: LocalDay; at: number }): Page | null {
  if (!hasText(i.draft)) return null;
  return {
    v: 1, kind: i.kind, day: i.day, at: i.at,
    ...(i.prompt ? { promptId: i.prompt.id, shelf: i.prompt.shelf, ask: i.prompt.text } : {}),
    ...textOf(i.kind, i.draft),
    tags: cleanTags(i.draft.tags),
  };
}
/** The same page with new words. Day, question, sharing and care entry stay as they are. */
export function editPage(p: Page, draft: Draft, at: number): Page | null {
  if (!hasText(draft)) return null;
  const { lines: _l, title: _t, body: _b, ...rest } = p;
  return { ...rest, ...textOf(p.kind, draft), tags: cleanTags(draft.tags), editedAt: at };
}
export function draftOf(p: Page, lineCount: number): Draft {
  const n = Math.max(lineCount, p.lines?.length ?? 0);
  return { title: p.title ?? '', lines: Array.from({ length: n }, (_, i) => p.lines?.[i] ?? ''), more: p.body ?? '', tags: p.tags };
}

/** One line for a list: the title, the question, or how it begins. */
export const headlineOf = (p: Pick<Page, 'title' | 'ask' | 'lines' | 'body'>): string =>
  p.title || p.ask || p.lines?.find((l) => l) || oneLine(p.body ?? '').slice(0, 90);

/** When I last answered each question. */
export function answeredIn(pages: readonly PageRow[]): Answered {
  const out: Answered = {};
  for (const p of pages) if (p.promptId && (!out[p.promptId] || out[p.promptId] < p.day)) out[p.promptId] = p.day;
  return out;
}
/** My tags, most recently used first. `pages` is newest first. */
export const recentTags = (pages: readonly PageRow[]): string[] => [...new Set(pages.flatMap((p) => p.tags))];
