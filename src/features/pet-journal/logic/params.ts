// The links other modules may open (spec 3.0). Pure: nothing here touches the address bar.
import { isShelf } from './pick';

export interface Origin { module: string; path: string }
const MODULE_ID = /^[a-z]+(-[a-z0-9]+)+$/;
const FEATURE_PATH = /^\/f\/([a-z]+(?:-[a-z0-9]+)+)(\/.*|\?.*)?$/;
const ITEM_ID = /^[\w.:-]{1,80}$/;

function asFeaturePath(value: string): Origin | null {
  const m = FEATURE_PATH.exec(value);
  if (!m) return null;
  const rest = m[2] ?? '/';
  return { module: m[1], path: rest.startsWith('?') ? `/${rest}` : rest };
}
/** A module id, or a path that begins with /f/<module-id>. Anything else is dropped: this never leads out of the app. */
export function parseFrom(raw: string | null | undefined): Origin | null {
  if (!raw) return null;
  if (MODULE_ID.test(raw)) return { module: raw, path: '/' };
  const plain = asFeaturePath(raw);
  if (plain) return plain;
  try {
    return asFeaturePath(decodeURIComponent(raw));
  } catch {
    return null;
  }
}
export const parseItem = (raw: string | null | undefined): string | undefined => (raw && ITEM_ID.test(raw) ? raw : undefined);

/** Adds `from` and `item` of the current screen to the next path of the flow. */
export function carry(path: string, query: URLSearchParams): string {
  const [base, own = ''] = path.split('?');
  const q = new URLSearchParams(own);
  const from = query.get('from');
  const item = parseItem(query.get('item'));
  if (from && parseFrom(from) && !q.has('from')) q.set('from', from);
  if (item && !q.has('item')) q.set('item', item);
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}

export interface EntryContext { hasPrompt(id: string): boolean; openRound: boolean }
/** Whether the root was opened with parameters it has to act on. */
export const isEntry = (q: URLSearchParams): boolean => q.get('new') === '1' || q.has('tool');
/** Whether resolving needs the question bank, or the rounds, to be loaded first. */
export const needsPrompts = (q: URLSearchParams): boolean => q.get('tool') === 'prompt' && q.has('id');
export const needsRounds = (q: URLSearchParams): boolean => q.get('tool') === 'gratitude';

/** Where an entry link leads inside the module, with `from` and `item` carried; '/' when there is nothing to open. */
export function resolveEntry(q: URLSearchParams, ctx: EntryContext): string {
  const to = (path: string): string => carry(path, q);
  if (q.get('new') === '1') return to('/free');
  switch (q.get('tool')) {
    case 'prompt': {
      const id = q.get('id');
      const shelf = q.get('shelf');
      if (id && ctx.hasPrompt(id)) return to(`/write/${id}`);
      if (isShelf(shelf)) return to(`/shelves/${shelf}`);
      return '/';
    }
    case 'gratitude': return to(ctx.openRound ? '/tides/write' : '/one');
    case 'one': return to('/one');
    default: return '/';
  }
}
