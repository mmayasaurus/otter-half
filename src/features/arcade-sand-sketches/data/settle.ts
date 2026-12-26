// Things that must happen exactly once, whichever phone gets there: finishing boards, gifts and pages, and the
// rewards, stats, notifications and feed lines that go with them. Everything here is safe to run again.
import { useEffect, useRef } from 'react';
import { link } from '@/core/nav';
import { db, now, useCollection, useConnection } from '@/core/sdk';
import { activity, day, notify, stats, useMySetting, useToday } from '@/core/services';
import { recordOutcome, rewardMoment, submitCoopRecord, type RewardGrant } from '@/kits/arcade-kit';
import { PAGES, pageById, puzzleById, type PackPuzzle } from '../content/pack';
import { isSolved } from '../logic/clues';
import { GAME_ID } from '../logic/constants';
import { packFinished, toGrid } from '../logic/shared';
import {
  C, LEDGER_ID, SETTING, boardDone, boardDoneKey, boardNoteKey, boardPuzzle, boardTitle, giftNoteKey, giftPuzzle, giftSolvedKey,
  solveId, unpackStates, workId, type BoardDoc, type GiftDoc, type LedgerDoc, type SolveDoc, type WorkDoc,
} from './model';
import { dropWork, later, openGift, updateIf, type People } from './store';

const RECENT_MS = 10 * 60_000;

/** Boards and gifts whose own screen is open: that screen settles and collects them, so it can show what they earned. */
export const onScreen = new Set<string>();

const dailyFeed = (text: string, sub: string, together: boolean): void => later(activity.post({
  feature: GAME_ID, text, link: link(GAME_ID, sub), together, key: `${GAME_ID}:day:${day.today()}`,
}));

/** Shells for the first picture of the day. Resolves with what was really granted. */
const firstOfDay = (): Promise<RewardGrant[]> => rewardMoment('run.first-of-day', { gameId: GAME_ID });

// ---------------------------------------------------------------- the Sketchbook

/** I uncovered a picture by myself. */
export async function settlePack(people: People, p: PackPuzzle): Promise<RewardGrant[]> {
  const id = solveId(p.id, people.me.id);
  if (!db.get(C.solves, id)) later(db.set<SolveDoc>(C.solves, id, { puzzle: p.id, by: people.me.id, at: now() }));
  dropWork(people.me.id, `p-${p.id}`);
  later(stats.record(GAME_ID, { result: 'done', vs: 'solo', mode: 'pack' }));
  dailyFeed(`uncovered “${p.title}” in the Sketchbook`, `/gallery/p-${p.id}`, false);
  return firstOfDay();
}

// ---------------------------------------------------------------- shared boards

export function countTogether(): number {
  const pictures = db.list<SolveDoc>(C.solves).filter((d) => d.data?.by === 'us').length;
  return pictures + db.list<BoardDoc>(C.boards).filter((d) => d.data?.source?.k === 'pattern' && boardDone(d.data)).length;
}

const boardLink = (id: string, b: BoardDoc): string => (b.source.k === 'pack' ? `/gallery/p-${b.source.id}` : `/gallery/b-${id}`);

function writeUsSolve(id: string, b: BoardDoc): void {
  if (b.source.k !== 'pack') return;
  const solve = solveId(b.source.id, 'us');
  if (!db.get(C.solves, solve)) later(db.set<SolveDoc>(C.solves, solve, { puzzle: b.source.id, by: 'us', at: b.doneAt ?? now(), board: id }));
}

/** Closes a solved board. Returns the rewards when this phone was the one that did it, otherwise null. */
export async function settleBoard(people: People, id: string, partnerIsHere: boolean): Promise<RewardGrant[] | null> {
  const changed = await updateIf<BoardDoc>(C.boards, id, (cur) => {
    if (!cur || boardDone(cur)) return null;
    const puzzle = boardPuzzle(cur);
    if (!puzzle || !isSolved(toGrid(cur.cells, cur.size).states, puzzle.clues)) return null;
    return { ...cur, status: 'done', doneAt: now(), cells: {}, ...packFinished(cur.cells, puzzle.mask, cur.size) };
  });
  const board = db.get<BoardDoc>(C.boards, id)?.data;
  if (!changed || !board) return null;
  writeUsSolve(id, board);
  later(notify.clear(boardNoteKey(id)));
  later(recordOutcome({ gameId: GAME_ID, kind: 'coop', key: id }));
  later(stats.record(GAME_ID, { result: 'done', vs: 'partner', mode: 'together', key: `board:${id}` }));
  later(submitCoopRecord(GAME_ID, 'pictures-together', countTogether(), 'higher'));
  const title = boardTitle(board);
  dailyFeed(board.source.k === 'pack' ? `finished the sketch “${title}” together` : 'uncovered a tide pattern together', boardLink(id, board), true);
  if (!partnerIsHere) {
    later(notify.partner({
      feature: GAME_ID, kind: 'info', key: boardDoneKey(id), link: link(GAME_ID, `/board/${id}`),
      title: 'Your shared sketch is uncovered', body: title,
    }));
  }
  return [...await firstOfDay(), ...await rewardMoment('coop.win', { gameId: GAME_ID, key: id })];
}

// ---------------------------------------------------------------- gifts

/** Marks a gift as uncovered. Only ever called on the receiver's phone, with the picture solved. */
export async function settleGift(people: People, id: string): Promise<RewardGrant[] | null> {
  const changed = await updateIf<GiftDoc>(C.gifts, id, (cur) =>
    (cur && cur.status === 'wrapped' && cur.to === people.me.id ? { ...cur, status: 'solved', solvedAt: now() } : null));
  const gift = db.get<GiftDoc>(C.gifts, id)?.data;
  if (!gift || gift.status !== 'solved') return null;
  dropWork(people.me.id, `g-${id}`);
  if (!changed) return null;
  const title = openGift(id, gift)?.t ?? 'a sketch';
  later(notify.clear(giftNoteKey(id)));
  later(notify.partner({
    feature: GAME_ID, kind: 'info', key: giftSolvedKey(id), link: link(GAME_ID, `/gallery/g-${id}`),
    title: `${people.me.name} uncovered “${title}”`, body: 'It\'s in the gallery now.',
  }));
  later(activity.post({
    feature: GAME_ID, together: true, key: `${GAME_ID}:gift:${id}`, link: link(GAME_ID, `/gallery/g-${id}`),
    text: `uncovered ${people.partner?.name ?? 'a'}${people.partner ? '\'s' : ''} sand sketch “${title}”`,
  }));
  later(stats.record(GAME_ID, { result: 'done', vs: 'partner', mode: 'gift-uncovered', key: `gift:${id}` }));
  later(submitCoopRecord(GAME_ID, 'gifts-uncovered', db.list<GiftDoc>(C.gifts).filter((d) => d.data?.status === 'solved').length, 'higher'));
  return [...await firstOfDay(), ...await rewardMoment('gift.solved', { gameId: GAME_ID, key: id })];
}

// ---------------------------------------------------------------- pages

export function finishedPages(solved: ReadonlySet<string>): string[] {
  return PAGES.filter((page) => page.puzzles.every((p) => solved.has(p.id))).map((page) => page.id);
}

async function settlePage(pageId: string): Promise<void> {
  const changed = await updateIf<LedgerDoc>(C.ledger, LEDGER_ID, (cur) =>
    (cur?.pages?.[pageId] ? null : { v: 1, pages: { ...cur?.pages, [pageId]: now() } }));
  if (!changed) return;
  const page = pageById(pageId);
  if (!page) return;
  await rewardMoment('coop.milestone', { gameId: GAME_ID, key: `page-${pageId}` });
  later(activity.post({
    feature: GAME_ID, together: true, key: `${GAME_ID}:page:${pageId}`, link: link(GAME_ID, `/pack?page=${pageId}`),
    text: `filled the ${page.title} page of the Sketchbook, together`,
  }));
  const pages = Object.keys(db.get<LedgerDoc>(C.ledger, LEDGER_ID)?.data.pages ?? {}).length;
  later(submitCoopRecord(GAME_ID, 'pages-filled', pages, 'higher'));
}

// ---------------------------------------------------------------- the sweeper

/** Mounted once, in App: finishes whatever a closed app or a lost connection left half done. */
export function useSettle(people: People): void {
  const { online } = useConnection();
  const solves = useCollection<SolveDoc>(C.solves);
  const boards = useCollection<BoardDoc>(C.boards);
  const gifts = useCollection<GiftDoc>(C.gifts);
  const work = useCollection<WorkDoc>(C.work);
  const ledger = useCollection<LedgerDoc>(C.ledger);
  const today = useToday();
  const loading = solves.loading || boards.loading || gifts.loading || work.loading || ledger.loading;
  const [collectedAt, setCollectedAt] = useMySetting<number>(SETTING.collectedAt, 0);
  const busy = useRef(new Set<string>());

  useEffect(() => {
    if (loading || !online) return;
    /** One attempt at a time per thing. A finished one stays marked, so changes elsewhere do not repeat it. */
    const once = (key: string, job: () => Promise<unknown>): void => {
      if (busy.current.has(key)) return;
      busy.current.add(key);
      later(job().catch((error: unknown) => {
        busy.current.delete(key);
        throw error;
      }));
    };
    const solved = new Set(solves.docs.flatMap((d) => (d.data ? [d.data.puzzle] : [])));
    const filled = ledger.docs.find((d) => d.id === LEDGER_ID)?.data?.pages ?? {};
    for (const pageId of finishedPages(solved)) if (!filled[pageId]) once(`page:${pageId}`, () => settlePage(pageId));

    let newest = collectedAt;
    for (const { id, data } of boards.docs) {
      if (!data?.source) continue;
      if (boardDone(data)) {
        if (data.source.k === 'pack' && puzzleById(data.source.id)) writeUsSolve(id, data);
        if (onScreen.has(id)) continue;
        // The reward table pays the phone that asks, so each of us collects our own share, once.
        if ((data.doneAt ?? 0) > collectedAt - RECENT_MS) once(`collect:${id}`, () => rewardMoment('coop.win', { gameId: GAME_ID, key: id }));
        newest = Math.max(newest, data.doneAt ?? 0);
      } else if (!onScreen.has(id)) {
        const puzzle = boardPuzzle(data);
        if (puzzle && isSolved(toGrid(data.cells, data.size).states, puzzle.clues)) once(`board:${id}`, () => settleBoard(people, id, false));
      }
    }
    for (const { id, data } of gifts.docs) {
      if (!data?.clues) continue;
      if (data.status === 'solved') {
        if (onScreen.has(id)) continue;
        if ((data.solvedAt ?? 0) > collectedAt - RECENT_MS) once(`collect:${id}`, () => rewardMoment('gift.solved', { gameId: GAME_ID, key: id }));
        newest = Math.max(newest, data.solvedAt ?? 0);
      } else if (data.to === people.me.id && !onScreen.has(id)) {
        const mine = work.docs.find((d) => d.id === workId(people.me.id, `g-${id}`))?.data;
        const puzzle = mine && giftPuzzle(id, data);
        if (puzzle && isSolved(unpackStates(mine.cells, data.size), puzzle.clues)) once(`gift:${id}`, () => settleGift(people, id));
      }
    }
    if (newest > collectedAt) later(Promise.resolve(setCollectedAt(newest)));
  }, [loading, online, solves.docs, boards.docs, gifts.docs, work.docs, ledger.docs, collectedAt, setCollectedAt, people]);

  // Daily patterns older than two days: nobody can come back to those.
  useEffect(() => {
    if (loading || !online) return;
    const oldest = day.add(today, -2);
    for (const { data } of work.docs) {
      if (!data?.key) continue;
      if (data.key.startsWith('t-d-') && data.key.slice(4) < oldest) dropWork(people.me.id, data.key);
    }
  }, [loading, online, today, work.docs, people.me.id]);
}

/** My own share of something that is already finished. Paid once, however often it is asked for. */
export const collect = (kind: 'coop.win' | 'gift.solved', id: string): Promise<RewardGrant[]> => rewardMoment(kind, { gameId: GAME_ID, key: id });
