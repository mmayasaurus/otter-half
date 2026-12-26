// The only file of this kit that imports rpg-content. Everything else sees it through the ContentPort.
import type { ContentIndex, Id } from '@/kits/rpg-engine';
import { CONTENT_V, defaultLoadout, defaultOrders, hasChapter, knownSkillsAt, loadIndex, manifest } from '@/kits/rpg-content';
import type { ContentPort } from './env';

export function createContentPort(): ContentPort {
  const listeners = new Set<() => void>();
  const wanted = new Set<Id>();
  let current: ContentIndex | undefined;
  return {
    contentV: CONTENT_V,
    get chapters() {
      return manifest.chapters.map(({ id, index, regionId }) => ({ id, index, regionId, available: hasChapter(id) }));
    },
    get: () => current,
    async load(chapterIds) {
      // chapters add up: one screen asking for less never takes a chapter away from another
      const all = [...new Set([...wanted, ...chapterIds])];
      const index = await loadIndex(all);
      for (const id of all) wanted.add(id);
      if (index !== current && all.length >= wanted.size) {
        current = index;
        for (const cb of [...listeners]) cb();
      }
      return index;
    },
    subscribe(cb) {
      listeners.add(cb);
      return () => { listeners.delete(cb); };
    },
    knownSkillsAt: (c, calling, level, path) => knownSkillsAt(c, calling, level, path),
    defaultLoadout: (c, calling, level, path) => defaultLoadout(c, calling, level, path),
    defaultOrders: (c, calling, level) => defaultOrders(c, calling, level),
  };
}
