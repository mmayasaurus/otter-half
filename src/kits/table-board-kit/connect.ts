// How `anim.layer` finds its board without a prop: boards register their root element, layers look for one nearby.
import type { AnimatorController } from './controller';

type Attach = (c: AnimatorController | null) => void;
const boards = new Map<Element, Attach>();
const watchers = new Set<() => void>();

export function registerBoard(el: Element, attach: Attach): () => void {
  boards.set(el, attach);
  for (const w of [...watchers]) w();
  return () => {
    boards.delete(el);
    for (const w of [...watchers]) w();
  };
}

/** Keeps a controller attached to the board around `node`, or to the first one beside it, whenever that board mounts. */
export function attachNearby(node: Element, controller: AnimatorController): () => void {
  let board: Element | null = null;
  const look = (): void => {
    const found = node.closest('[data-tb-board]') ?? node.parentElement?.querySelector('[data-tb-board]') ?? null;
    const next = found && boards.has(found) ? found : null;
    if (next === board) return;
    if (board) boards.get(board)?.(null);
    board = next;
    if (board) boards.get(board)?.(controller);
  };
  watchers.add(look);
  look();
  return () => {
    watchers.delete(look);
    if (board) boards.get(board)?.(null);
  };
}
