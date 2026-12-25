// UsRef builders and in-feature routes (spec section 3). Kinds published: list, item, done, run.
import type { UsRef } from '@/kits/us-common-kit';
import { FEATURE } from './constants';

export const listRef = (id: string, title: string, emoji?: string): UsRef => ({ module: FEATURE, kind: 'list', id, title, emoji });
export const itemRef = (id: string, title: string, emoji?: string): UsRef => ({ module: FEATURE, kind: 'item', id, title, emoji });
export const doneRef = (id: string, title: string, emoji?: string): UsRef => ({ module: FEATURE, kind: 'done', id, title, emoji });
export const runRef = (id: string, title: string, emoji?: string): UsRef => ({ module: FEATURE, kind: 'run', id, title, emoji });

export const routes = {
  home: '/',
  newList: '/new',
  newPacking: '/new/packing',
  list: (listId: string) => `/list/${encodeURIComponent(listId)}`,
  item: (listId: string, itemId: string) => `/list/${encodeURIComponent(listId)}/item/${encodeURIComponent(itemId)}`,
  run: (listId: string) => `/list/${encodeURIComponent(listId)}/run`,
  staples: (listId: string) => `/list/${encodeURIComponent(listId)}/staples`,
  settings: (listId: string) => `/list/${encodeURIComponent(listId)}/settings`,
  templates: '/templates',
  removed: '/removed',
  add: '/add',
};
