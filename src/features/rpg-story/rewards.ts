// What reaches the rest of the app (spec section 7): platform rewards, the feed, notices and the keepsake. No amounts here.
import { useEffect, useRef } from 'react';
import { keepsakes } from '@/core/keepsakes';
import { day } from '@/core/services';
import { now, useDoc } from '@/core/sdk';
import { hash32 } from '@/kits/rpg-engine';
import type { ChapterDef } from '@/kits/rpg-engine';
import { rpgMoments, useReceipt } from '@/kits/rpg-save';
import { FESTIVALS } from './book';
import { markSeen, seen } from './local';
import { cardLines, cardReady, openFor, partyOver, tiedLine } from './rules/festival';
import { seatName, speak } from './rules/walk';
import { t } from './parts';
import { CARD, FEED } from './strings';
import type { FestivalDoc } from './types';
import { book } from './useScene';
import type { Scene } from './useScene';

export const againLink = (runId: string): string => `/f/rpg-story/r/${encodeURIComponent(runId)}/again`;
export const partyLink = (runId: string): string => `/f/rpg-story/r/${encodeURIComponent(runId)}/festival`;

/** One id per vote. The kit's receipt keys take neither '#' nor more than 64 characters. */
export function voteId(runId: string, beat: string, visit: number): string {
  const id = `vote.${runId}.${beat}.${visit}`;
  if (id.length <= 56 && /^[A-Za-z0-9._-]+$/.test(id)) return id;
  return `vote.${hash32(id).toString(36)}${hash32(`${id}|2`).toString(36)}`;
}

/** Runs `work` once per phone; a failure leaves it to the next visit. */
async function once(scope: string, key: string, busy: Set<string>, work: () => Promise<unknown>): Promise<void> {
  const id = `${scope}/${key}`;
  if (seen(scope, key) || busy.has(id)) return;
  busy.add(id);
  try {
    await work();
    markSeen(scope, key);
  } catch { /* the next visit asks again, and every one of these may be asked twice */ } finally {
    busy.delete(id);
  }
}
const busy = new Set<string>();

/** My share of what this page brought, asked for from my own phone. */
export function useRewards(scene: Scene): void {
  const { page, me, run, runId, star, regionName, index, ref, online } = scene;
  const receipt = useReceipt(`run.${runId}`);
  const inSync = page.marks.filter((m) => m.k === 'cross' && m.how === 'in-sync' && m.picks[me] !== undefined).map((m) => voteId(runId, m.beat, m.visit)).join(' ');
  useEffect(() => {
    if (!online || !inSync) return;
    for (const id of inSync.split(' ')) void once(runId, id, busy, () => rpgMoments.jointAct(id, 'rpg-story'));
  }, [inSync, online, runId]);

  const done = run?.status === 'done' && receipt !== undefined;
  const took = receipt?.took.includes(me) ?? false;
  const tied = run?.kind === 'tieup' && run.outcome?.result === 'tied';
  const names = { a: seatName(page.cast, 'a'), b: seatName(page.cast, 'b') };
  const line = tied ? tiedLine(index.get<ChapterDef>('chapter', ref.chapterId)?.feed?.tied, { ...names, region: regionName, ...(star ? { star } : {}) }, speak) : '';
  useEffect(() => {
    if (!done || !online) return;
    if (took) void once(runId, 'paid', busy, async () => {
      await rpgMoments.nodeDone(runId, 'rpg-story');
      await rpgMoments.firstTry('rpg-story');
    });
    if (tied) void once(runId, 'tied', busy, async () => {
      // the chapter's own words go first: the kit's plain line has the same key and stays home
      await rpgMoments.post('chapter', clip(line), { weight: 3, dedupeKey: `rpg.chapter.${ref.chapterId}`, link: againLink(runId) });
      await rpgMoments.milestone('chapter', ref.chapterId);
    });
    // `line` may gain the star's name later; the feed keeps what was posted
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, took, tied, online, runId, ref.chapterId]);
}
const clip = (s: string): string => (Array.from(s).length > 90 ? `${Array.from(s).slice(0, 89).join('')}…` : s);

export const postStar = (scene: Scene, star: string): Promise<void> =>
  rpgMoments.post('star', clip(t(FEED.star, { region: scene.regionName, star })), { weight: 2, dedupeKey: `rpg.star.${scene.ref.chapterId}`, link: againLink(scene.runId) }).catch(() => undefined);
export const postToasts = (scene: Scene): Promise<void> =>
  rpgMoments.post('toast', clip(t(FEED.toasts, { region: scene.regionName })), { weight: 1, dedupeKey: `rpg.toast.${scene.ref.chapterId}`, link: againLink(scene.runId) }).catch(() => undefined);

const tagOf = (scene: Scene): string => `festival.${scene.ref.chapterId}`;

/** The party's follow-ups while any of its screens is open: the card, and one notice when I leave something for my partner. */
export function useParty(scene: Scene, on: boolean): FestivalDoc | undefined {
  const { data: f } = useDoc<FestivalDoc>(FESTIVALS, on ? scene.ref.chapterId : null);
  const over = on && partyOver(f, scene.page.cast, scene.star);
  const latest = useRef({ scene, f, on });
  latest.current = { scene, f, on };

  const ready = on && scene.seat !== null && scene.online && cardReady(f, scene.page.cast, scene.star, now());
  useEffect(() => {
    if (!ready) return;
    const { scene: s, f: doc } = latest.current;
    if (!doc) return;
    void once('card', s.ref.chapterId, busy, async () => {
      const chapter = s.index.get<ChapterDef>('chapter', s.ref.chapterId);
      await keepsakes.saveCard({
        kind: 'rpg-chapter', id: s.ref.chapterId, moduleId: 'rpg-story', day: day.today(), title: Array.from(t(CARD.title, { chapter: chapter?.title ?? s.page.title })).slice(0, 48).join(''),
        lines: cardLines(doc, s.page.cast, s.star, (x, v) => speak(x, v)), art: '🪢', palette: 'gold', link: againLink(s.runId), by: 'raft',
      });
      await book.stampCard(s.ref.chapterId);
    });
  }, [ready]);
  useEffect(() => {
    if (over) void once('party', scene.ref.chapterId, busy, () => rpgMoments.resolved(tagOf(latest.current.scene)));
  }, [over, scene.ref.chapterId]);

  useEffect(() => {
    if (!on) return undefined;
    const left = (): void => {
      const { scene: s, f: doc } = latest.current;
      const mine = doc && (doc.toasts?.[s.me] || doc.star?.offers.some((o) => o.by === s.me));
      if (!mine || !s.partner || s.partnerIn || !openFor(doc, s.page.cast, s.partner, s.star)) return;
      void rpgMoments.waiting('together', tagOf(s), partyLink(s.runId)).catch(() => undefined);
    };
    const hidden = (): void => { if (document.visibilityState === 'hidden') left(); };
    document.addEventListener('visibilitychange', hidden);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      left();
    };
  }, [on]);
  return f;
}
