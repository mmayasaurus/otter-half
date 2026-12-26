// Everything the book reads. What belongs to another feature is read here and nowhere else, through tolerant readers
// (logic/pages.ts); this module writes to none of it (spec 5.1).
import { useEffect, useMemo, useState } from 'react';
import { useFeature } from '@/core/registry';
import { db, useCollection, useDoc } from '@/core/sdk';
import { hasChapter, loadChapter, manifest, useContent } from '@/kits/rpg-content';
import type { ContentIndex, HeroBuild, Id, MemberId } from '@/kits/rpg-engine';
import { useCampaign, useParty } from '@/kits/rpg-save';
import type { Campaign, PartyView } from '@/kits/rpg-save';
import { namesFrom, type Tender } from './logic/names';
import { FRAY, readFestival, readPage, type Festival, type ScenePageDoc } from './logic/pages';
import type { Names } from './logic/tell';

// ----- waiting --------------------------------------------------------------------------------------------------------

/** True once `done`, or after `ms`: a slow answer never holds a page back for good. */
export function useAtMost(done: boolean, ms: number): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (done || late) return undefined;
    const timer = setTimeout(() => setLate(true), ms);
    return () => clearTimeout(timer);
  }, [done, late, ms]);
  return done || late;
}

/** True once the server was asked for these collections, or could not be. The cache alone may be a visit old. */
export function useAsked(...colls: string[]): boolean {
  const key = colls.join(' ');
  const [asked, setAsked] = useState('');
  useEffect(() => {
    let live = true;
    void Promise.all(key.split(' ').map((c) => db.load(c))).catch(() => undefined).then(() => { if (live) setAsked(key); });
    return () => { live = false; };
  }, [key]);
  return asked === key;
}

// ----- content and names ----------------------------------------------------------------------------------------------

/** The bench can pretend that nothing can be downloaded. */
export const bench = { offline: false };

export interface Book {
  index: ContentIndex | null;
  /** Content is here, or it is time to go on without it. */
  settled: boolean;
  /** Names and pictures need a connection. */
  offline: boolean;
  retry(): void;
  names: Names;
  party: PartyView;
  campaign: Campaign | null;
  me: HeroBuild | undefined;
  partnerId: MemberId | null;
  /** In seat order. The second is Fray while nobody else is there. */
  tenders: Tender[];
}

const CONTENT_MS = 600;
/** The core and these chapters. A chapter that cannot be had does not take the others with it. */
export function useBook(chapterIds: readonly Id[]): Book {
  const full = useContent(chapterIds);
  const missing = full.missing;
  const rest = useContent(missing ? chapterIds.filter((id) => !missing.includes(id)) : chapterIds);
  const party = useParty();
  const { campaign } = useCampaign();
  const { me, partner, seat } = party;
  const cut = import.meta.env.DEV && bench.offline;
  const index = cut ? null : full.index ?? rest.index;
  const tenders = useMemo(() => {
    const mine = me && { memberId: me.memberId, name: me.name };
    const other = partner ? { memberId: partner.memberId, name: partner.name } : { memberId: FRAY, name: 'Fray' };
    return (seat === 'b' ? [other, mine] : [mine, other]).filter((t): t is Tender => t !== undefined);
  }, [me, partner, seat]);
  const names = useMemo(() => namesFrom(index, tenders), [index, tenders]);
  const settled = useAtMost(cut || (full.status !== 'loading' && rest.status !== 'loading'), CONTENT_MS);
  return {
    index, settled, names, party, campaign, me, tenders, partnerId: partner?.memberId ?? null,
    offline: cut || (full.status === 'missing' && full.reason === 'offline'), retry: full.retry,
  };
}

export interface ChapterInfo { id: Id; index: number; title: string; regionId?: Id }
/** Chapters the couple has reached, oldest first. Nothing past the current one is ever named (spec 3.3). */
export function chaptersSoFar(campaign: Campaign | null, index: ContentIndex | null): ChapterInfo[] {
  if (!campaign) return [];
  const { chapterId } = campaign;
  const now = manifest.chapters.find((c) => c.id === chapterId);
  if (now) return manifest.chapters.filter((c) => c.index <= now.index).map(({ id, index: n, title, regionId }) => ({ id, index: n, title, regionId }));
  const own = index?.has('chapter', chapterId) ? index.chapter(chapterId) : undefined;
  return own ? [{ id: own.id, index: own.index, title: own.title, regionId: own.regionId }] : [{ id: chapterId, index: 0, title: '' }];
}

/** Which place each creature of a chapter comes from. */
export function useHomes(chapterIds: readonly Id[]): Record<Id, Id> {
  const key = chapterIds.filter(hasChapter).join(' ');
  const [homes, setHomes] = useState<Record<Id, Id>>({});
  useEffect(() => {
    let live = true;
    void Promise.all(key.split(' ').filter(Boolean).map((id) => loadChapter(id).catch(() => null))).then((packs) => {
      if (live) setHomes(Object.fromEntries(packs.flatMap((p) => (p?.looseEnds ?? []).map((d) => [d.id, p!.chapter.regionId]))));
    });
    return () => { live = false; };
  }, [key]);
  return homes;
}

// ----- rpg-story ------------------------------------------------------------------------------------------------------

export const STORY = 'rpg-story';
export const CAMPFIRE = 'rpg-campfire';
export const pagesOf = (chapterId: Id): string => `${STORY}.pages.${chapterId}`;
export const FESTIVALS = `${STORY}.festivals`;

export function usePages(chapterId: Id): ScenePageDoc[] {
  const { docs } = useCollection<unknown>(pagesOf(chapterId));
  return useMemo(() => docs.map((d) => readPage(d.id, d.data)).filter((p): p is ScenePageDoc => p !== undefined), [docs]);
}
export function useFestival(chapterId: Id | null): Festival | undefined {
  const { data } = useDoc<unknown>(FESTIVALS, chapterId);
  return useMemo(() => readFestival(data), [data]);
}
/** Whether another room of the Adventure exists in this build. */
export const useDoor = (id: string): boolean => useFeature(id).feature !== undefined;
