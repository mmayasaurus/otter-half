// Everything the Pocket reads and writes. Notes are always merged, never set, so the other one's line survives.
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { link } from '@/core/nav';
import { useFeatures } from '@/core/registry';
import type { Feature } from '@/core/registry';
import { rewards, settings, useMySetting } from '@/core/services';
import { ConflictError, OfflineError, connection, db, now, session, useCollection, useConnection, useMe, usePartner } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { toast } from '@/core/ui';
import { raftDayKey, raftDayStart, useRaftDay, wordMoment } from '@/kits/word-duo-kit';
import { useFindStats, useFinds, useLexicon } from '@/kits/word-kit';
import type { MemberId, Word } from '@/kits/word-kit';
import { FEED, REASON, SOLO, copy, questionFor } from './content';
import { SORTS, asSort } from './logic/album';
import type { GroupContext, Sort } from './logic/album';
import { MARKS, MODULE, NOTES, albumOf, buildPocket, cleanLine, readNote } from './logic/pocket';
import type { AlbumWord, Kind, Line, PocketMark, PocketNote, PocketWord } from './logic/pocket';
import { stoneOf } from './logic/stone';
import { runMoments } from './moments';
import type { MomentIO } from './moments';
import { monthOf } from './words';

const ICON = '📖';
const LINE_SHELLS = 2;
const SETTLE_MS = 400;
const MY_SETTINGS = 'core.mysettings';
const SEEN_AT = 'word-pocket.seenAt';
const MILESTONE_SEEN = 'word-pocket.milestoneSeen';
const SORT = 'word-pocket.sort';

// ---- reading -------------------------------------------------------------------------------------------------------

export interface PocketData {
  me: Member;
  partner: Member | null;
  pocket: ReadonlyMap<Word, PocketWord>;
  album: AlbumWord[];
  stats: { count: number; mine: number; theirs: number; queued: number };
  dayKey: string;
  stone: AlbumWord | null;
  question: string;
  /** False while an empty album may only mean that the phone has not finished reading. */
  settled: boolean;
  /** The meanings have been read. */
  notesRead: boolean;
  /** A member's name, mine too: this is a shared book. 'someone' for a member who has left. */
  nameOf(id: MemberId): string;
  /** A game's title; 'a word game' when it is not installed. */
  gameName(id: string): string;
  groups: GroupContext;
}

/** Finds and vouches have no loading flag: give the phone a moment before calling something missing. */
export function useWaited(): boolean {
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), SETTLE_MS);
    return () => clearTimeout(timer);
  }, []);
  return waited;
}

/** The album and its people, live. App calls it once and hands it down; the widget calls it for itself. */
export function usePocketData(): PocketData {
  const me = useMe();
  const partner = usePartner();
  const finds = useFinds();
  const stats = useFindStats();
  const { vouched } = useLexicon();
  const { docs: notes, loading } = useCollection<PocketNote>(NOTES);
  const { features } = useFeatures();
  const { dayKey } = useRaftDay();
  const partnerId = partner?.id ?? null;
  const partnerName = partner?.name ?? null;

  const waited = useWaited();

  const pocket = useMemo(() => buildPocket(finds, vouched, notes, me.id, partnerId), [finds, vouched, notes, me.id, partnerId]);
  const album = useMemo(() => albumOf(pocket), [pocket]);
  const stone = useMemo(() => stoneOf(album, dayKey, raftDayStart(dayKey)), [album, dayKey]);
  const names = useMemo(() => {
    const titles = new Map(features.map((feature) => [feature.id, feature.title]));
    return {
      nameOf: (id: MemberId) => (id === me.id ? me.name : id === partnerId && partnerName ? partnerName : copy.someone),
      gameName: (id: string) => (id === MODULE ? copy.ownGame : (titles.get(id) ?? copy.unknownGame)),
      groups: { meId: me.id, partner: partnerId && partnerName ? { id: partnerId, name: partnerName } : null, monthOf },
    };
  }, [features, me.id, me.name, partnerId, partnerName]);

  return useMemo(() => ({
    me, partner, pocket, album, stats, dayKey, stone, ...names,
    question: partnerId ? questionFor(dayKey) : SOLO.stone,
    settled: album.length > 0 || (waited && !loading),
    notesRead: !loading,
  }), [me, partner, partnerId, pocket, album, stats, dayKey, stone, names, waited, loading]);
}

export const PocketContext = createContext<PocketData | null>(null);

export function usePocket(): PocketData {
  const data = useContext(PocketContext);
  if (!data) throw new Error('usePocket() works inside the Pocket only');
  return data;
}

/** The note itself, also for a word that is neither found nor vouched for any more. */
export function useNote(word: Word): PocketNote | null {
  const { docs } = useCollection<PocketNote>(NOTES);
  return useMemo(() => docs.find((doc) => doc.id === word)?.data ?? null, [docs, word]);
}

export function useSort(): [Sort, (sort: Sort) => void] {
  const [stored, store] = useMySetting<Sort>(SORT, SORTS[0]);
  return [asSort(stored), (sort) => void store(sort).catch(failed)];
}

// ---- my visit ------------------------------------------------------------------------------------------------------

export interface Visit {
  /** When I last looked at the album, fixed for this visit; 0 on a first visit, null until it is known. */
  base: number | null;
  /** The highest count milestone I have seen the ceremony of; null until it is known. */
  milestoneSeen: number | null;
  /** The alphabet shelf has lit up once already. */
  shelfLit: { current: boolean };
}

/** One visit lasts as long as App stays mounted. */
export function useVisit(): Visit {
  const shelfLit = useRef(false);
  const [base, setBase] = useState<number | null>(null);
  const [milestoneSeen] = useMySetting<number>(MILESTONE_SEEN, 0);
  useEffect(() => {
    let alive = true;
    void db.load(MY_SETTINGS).catch(() => undefined).then(() => {
      if (alive) setBase(settings.getMine<number>(SEEN_AT, 0));
    });
    return () => {
      alive = false;
    };
  }, []);
  return useMemo(() => ({ base, milestoneSeen: base === null ? null : milestoneSeen, shelfLit }), [base, milestoneSeen]);
}

export const markSeen = (): void => void settings.setMine(SEEN_AT, now()).catch(quiet('the visit was not noted'));
export const markMilestone = (n: number): void => void settings.setMine(MILESTONE_SEEN, n).catch(quiet('the ceremony was not noted'));

// ---- writing -------------------------------------------------------------------------------------------------------

function quiet(what: string): (error: unknown) => void {
  return (error) => console.warn(`[word-pocket] ${what}`, error);
}

export function failed(error: unknown): void {
  console.warn('[word-pocket] a change was not saved', error);
  toast(copy.failed, { tone: 'warn', key: 'word-pocket-failed' });
}

const noteOf = (word: Word): PocketNote | undefined => db.get<PocketNote>(NOTES, word)?.data;
const myId = (): MemberId => {
  const id = session.get().me?.id;
  if (!id) throw new Error('The Pocket needs a signed-in session');
  return id;
};

/**
 * Writes my line and puts it on top. Resolves with the Shells this phone was paid for a first meaning, usually 0.
 * `k` goes along as an explicit null: a merge would otherwise keep the kind of the line before.
 */
export async function saveLine(word: Word, text: string, kind: Kind | null): Promise<number> {
  const me = myId();
  const t = cleanLine(text);
  if (t === '') return 0;
  const note = noteOf(word);
  const first = typeof note?.firstAt !== 'number';
  // A phone whose clock runs behind must still end up on top of the line it replaces.
  const { current } = readNote(note, me, session.get().partner?.id ?? null);
  const at = Math.max(now(), (current?.at ?? 0) + 1);
  await db.merge(NOTES, word, { word, lines: { [me]: { t, k: kind, at } }, ...(first ? { firstAt: at } : {}) });
  if (!first) return 0;

  void wordMoment(MODULE, {
    type: 'milestone', key: `line-day:${me}:${raftDayKey()}`, feedText: FEED.firstLine(word), link: link(MODULE, `/w/${word}`), icon: ICON,
  });
  const receipt = await rewards.grant({ feature: MODULE, reason: REASON.line, shells: LINE_SHELLS, key: `${MODULE}:line:${word}`, quiet: true });
  return receipt.queued ? 0 : receipt.shells;
}

/** Takes my line away; the other one's, if any, is on top again. */
export async function removeLine(word: Word): Promise<void> {
  await db.merge(NOTES, word, { lines: { [myId()]: null } });
}

/** Puts a removed line back as it was, with its own time. */
export async function restoreLine(word: Word, line: Line): Promise<void> {
  await db.merge(NOTES, word, { word, lines: { [line.by]: { t: line.text, k: line.kind, at: line.at } } });
}

export async function toggleStar(word: Word, on: boolean): Promise<void> {
  await db.merge(NOTES, word, on ? { word, stars: { [myId()]: now() } } : { stars: { [myId()]: null } });
}

// ---- shared moments ------------------------------------------------------------------------------------------------

const momentIO: MomentIO = {
  online: () => connection.get().online,
  load: () => db.load(MARKS),
  marked: (id) => db.get<PocketMark>(MARKS, id) !== undefined,
  pay: async ({ key, reason, pearls }) => void (await rewards.grant({ feature: MODULE, reason, pearls, key })),
  async mark(id) {
    const mark: PocketMark = { at: now(), by: myId() };
    try {
      await db.set(MARKS, id, mark, { ifRev: 0 });
      return 'created';
    } catch (error) {
      if (error instanceof OfflineError) return 'offline';
      if (!(error instanceof ConflictError)) throw error;
      // The answer to an earlier try can get lost: then the mark in the way is this very one.
      const there = db.get<PocketMark>(MARKS, id)?.data;
      return there?.by === mark.by && there.at === mark.at ? 'created' : 'taken';
    }
  },
  post: async ({ key, feedText, sub }) =>
    void (await wordMoment(MODULE, { type: 'milestone', key, feedText, link: link(MODULE, sub), icon: ICON, together: true })),
};

/** Looks for milestones after every change to the album and whenever the connection returns, one look at a time. */
export function useSharedMoments({ pocket, me, partner }: PocketData): void {
  const { online } = useConnection();
  const busy = useRef(false);
  const again = useRef<(() => void) | null>(null);
  const partnerId = partner?.id ?? null;
  useEffect(() => {
    if (!online || !partnerId) return;
    const look = (): void => {
      if (busy.current) {
        again.current = look;
        return;
      }
      busy.current = true;
      void runMoments(momentIO, pocket, [me.id, partnerId])
        .catch(quiet('a shared moment has to wait'))
        .finally(() => {
          busy.current = false;
          const next = again.current;
          again.current = null;
          next?.();
        });
    };
    look();
  }, [pocket, me.id, partnerId, online]);
}

/** Games a member can really open: nothing hidden, nothing that is not there. */
export const installed = (features: readonly Feature[]): Feature[] => features.filter((feature) => feature.status !== 'hidden' && feature.listed);
