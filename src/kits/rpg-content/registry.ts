import { buildIndex } from '@/kits/rpg-engine';
import type { ChapterPack, ContentIndex, CorePack, Id } from '@/kits/rpg-engine';
import { buildManifest, type ChapterEntry } from './manifest';

export type MissingReason = 'not-built' | 'offline' | 'bad-pack';

/** Every way loading content can fail. `reason` says what a screen should offer. */
export class ContentError extends Error {
  readonly reason: MissingReason;
  readonly chapterId?: Id;
  constructor(reason: MissingReason, chapterId?: Id, cause?: unknown) {
    super(`rpg-content: ${reason}${chapterId ? ` (${chapterId})` : ''}`, cause === undefined ? undefined : { cause });
    this.name = 'ContentError';
    this.reason = reason;
    this.chapterId = chapterId;
  }
}

/** Lazy importers. Tests pass stubs; the app passes the real chunks (`appSources`). */
export interface Sources {
  core: () => Promise<{ default: CorePack }>;
  /** Keyed by path, for example `../rpg-pack-shallows/index.ts`. */
  packs: Record<string, () => Promise<unknown>>;
  /** The practice chapter `fx0`; undefined in production builds. */
  fixture?: () => Promise<{ default: ChapterPack }>;
}

const KEPT_INDEXES = 3;

const isPackList = (x: unknown): x is ChapterPack[] =>
  Array.isArray(x) && x.every((p) => typeof p === 'object' && p !== null && typeof (p as { id?: unknown }).id === 'string');

export function createRegistry(sources: Sources) {
  const packLoader = (packId: string) => sources.packs[`../${packId}/index.ts`];
  const manifest = buildManifest((packId) => packLoader(packId) !== undefined);
  const byId = new Map<Id, ChapterEntry>(manifest.chapters.map((c) => [c.id, c]));

  let corePromise: Promise<CorePack> | undefined;
  let fixturePromise: Promise<ChapterPack> | undefined;
  const packPromises = new Map<string, Promise<ChapterPack[]>>();
  const loadedIds = new Map<string, ReadonlySet<Id>>();
  const indexes = new Map<string, Promise<ContentIndex>>();

  function loadCore(): Promise<CorePack> {
    corePromise ??= sources.core().then(
      (m) => m.default,
      (cause: unknown) => {
        corePromise = undefined;
        throw new ContentError('offline', undefined, cause);
      },
    );
    return corePromise;
  }

  function loadPack(packId: string, importer: () => Promise<unknown>): Promise<ChapterPack[]> {
    let p = packPromises.get(packId);
    if (!p) {
      p = importer().then(
        (m) => {
          const list = (m as { default?: unknown } | null | undefined)?.default;
          if (!isPackList(list)) throw new ContentError('bad-pack');
          loadedIds.set(packId, new Set(list.map((c) => c.id)));
          return list;
        },
        (cause: unknown) => {
          packPromises.delete(packId);
          throw new ContentError('offline', undefined, cause);
        },
      );
      packPromises.set(packId, p);
    }
    return p;
  }

  async function loadChapter(chapterId: Id): Promise<ChapterPack> {
    if (chapterId === 'fx0' && sources.fixture) {
      fixturePromise ??= sources.fixture().then(
        (m) => m.default,
        (cause: unknown) => {
          fixturePromise = undefined;
          throw new ContentError('offline', chapterId, cause);
        },
      );
      return fixturePromise;
    }
    const entry = byId.get(chapterId);
    const importer = entry && packLoader(entry.packId);
    if (!entry || !importer) throw new ContentError('not-built', chapterId);
    let list: ChapterPack[];
    try {
      list = await loadPack(entry.packId, importer);
    } catch (e) {
      throw e instanceof ContentError ? new ContentError(e.reason, chapterId, e.cause) : new ContentError('bad-pack', chapterId, e);
    }
    const found = list.find((c) => c.id === chapterId);
    if (!found) throw new ContentError('not-built', chapterId);
    return found;
  }

  function hasChapter(chapterId: Id): boolean {
    if (chapterId === 'fx0') return sources.fixture !== undefined;
    const entry = byId.get(chapterId);
    if (!entry?.available) return false;
    const loaded = loadedIds.get(entry.packId);
    return loaded ? loaded.has(chapterId) : true;
  }

  function preloadChapter(chapterId: Id): void {
    loadChapter(chapterId).catch((e: unknown) => {
      if (!(e instanceof ContentError)) throw e;      // a failed warm-up is not news: the real load will report it
    });
  }

  function loadIndex(chapterIds: readonly Id[] = []): Promise<ContentIndex> {
    const ids = [...new Set(chapterIds)].sort();
    const key = ids.join(' ');
    const kept = indexes.get(key);
    if (kept) {
      indexes.delete(key);                            // most recently used goes last
      indexes.set(key, kept);
      return kept;
    }
    const made = Promise.all([loadCore(), Promise.all(ids.map(loadChapter))]).then(([core, chapters]) => {
      try {
        return buildIndex(core, chapters);
      } catch (cause) {
        throw new ContentError('bad-pack', ids[0], cause);
      }
    });
    indexes.set(key, made);
    made.catch(() => {
      if (indexes.get(key) === made) indexes.delete(key);
    });
    while (indexes.size > KEPT_INDEXES) indexes.delete(indexes.keys().next().value as string);
    return made;
  }

  /** Which of these chapters cannot be loaded, and why. Never rejects. */
  async function findMissing(chapterIds: readonly Id[]): Promise<{ missing: Id[]; reason?: MissingReason }> {
    const missing: Id[] = [];
    let reason: MissingReason | undefined;
    const results = await Promise.allSettled(chapterIds.map(loadChapter));
    results.forEach((r, i) => {
      if (r.status === 'fulfilled') return;
      missing.push(chapterIds[i]!);
      reason ??= r.reason instanceof ContentError ? r.reason.reason : 'bad-pack';
    });
    return { missing, reason };
  }

  /** Drops promises that ended badly for a reason other than the network, so a retry really tries again. */
  function forget(chapterIds: readonly Id[]): void {
    for (const id of chapterIds) {
      const packId = byId.get(id)?.packId;
      if (packId && !loadedIds.has(packId)) packPromises.delete(packId);
    }
  }

  return { manifest, loadCore, loadChapter, hasChapter, preloadChapter, loadIndex, findMissing, forget };
}
export type Registry = ReturnType<typeof createRegistry>;

const appSources: Sources = {
  core: () => import('./core'),
  // The one sanctioned cross-folder glob: chapter packs plug in by existing.
  packs: import.meta.glob('../rpg-pack-*/index.ts'),
  fixture: import.meta.env.DEV || import.meta.env.MODE === 'test' ? () => import('./fixture') : undefined,
};

export const registry: Registry = createRegistry(appSources);
