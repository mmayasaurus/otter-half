// Ref builders and in-feature paths. There is deliberately no ref for a wish and none for a stash item.
import type { UsRef } from '@/kits/us-common-kit';
import { FEATURE } from './constants';

export const dreamRef = (id: string, title: string): UsRef => ({ module: FEATURE, kind: 'dream', id, title, emoji: '🌠' });
export const giftRef = (id: string, title: string): UsRef => ({ module: FEATURE, kind: 'gift', id, title, emoji: '🎁' });

const seg = encodeURIComponent;
export const routes = {
  home: '/', add: '/new', made: '/made', mine: '/lists/mine', theirs: '/lists/theirs', gifts: '/gifts', removed: '/removed',
  dream: (id: string) => `/dream/${seg(id)}`,
  done: (id: string) => `/dream/${seg(id)}/done`,
  gift: (id: string) => `/gift/${seg(id)}`,
  stash: '/stash', stashNew: '/stash/new', stashRemoved: '/stash/removed',
  stashItem: (id: string) => `/stash/${seg(id)}`,
  give: (id: string) => `/stash/${seg(id)}/give`,
};
