// A finished tale as a book (spec 3.10). The one place where both halves of a split scene are read.
import { nodeOf, hasNode } from './walk';
import { fill } from './text';
import type { Names } from './text';
import type { ChoiceId, How, Seat, Tale, TaleNode } from '../types';

export interface TalePage {
  text: string;
  /** Whose half this is. */
  by?: Seat;
}

export interface Told {
  path: readonly string[];
  stops: readonly { n: string; how?: How; pick?: ChoiceId }[];
}

/** "So you two opened the pantry." */
export function forkLine(node: TaleNode, stop: { how?: How; pick?: ChoiceId } | undefined): string | null {
  if (!stop?.how) return null;
  if (stop.how === 'compromise') return node.compromise?.line ?? null;
  const did = node.choices?.find((c) => c.id === stop.pick)?.did;
  return did ? `So you two ${did}.` : null;
}

const PARAGRAPH = '\n\n';

export function bookPages(tale: Tale, run: Told, names: Names): TalePage[] {
  const pages: TalePage[] = [];
  for (const id of run.path) {
    if (!hasNode(tale, id)) continue;
    const node = nodeOf(tale, id);
    pages.push({ text: fill(node.text.join(PARAGRAPH), names) });
    if (node.split) {
      pages.push({ text: fill(node.split.a.text, names), by: 'a' });
      pages.push({ text: fill(node.split.b.text, names), by: 'b' });
    }
    const line = forkLine(node, run.stops.find((s) => s.n === id));
    if (line) pages.push({ text: line });
    if (node.ending) pages.push({ text: `${node.ending.title}${PARAGRAPH}${node.ending.line}` });
  }
  return pages;
}
