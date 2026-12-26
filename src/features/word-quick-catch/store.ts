// Everything Quick Catch stores and sends (spec 5 and 7). The only file that writes documents.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { rng } from '@/core/gamekit';
import { link } from '@/core/nav';
import { db, newId, now, session, useCollection, useConnection, useMe, usePartner } from '@/core/sdk';
import type { Doc, Member } from '@/core/sdk';
import { notify, useInbox, useMySetting, useSpaceSetting } from '@/core/services';
import { DuoError, raftDayKey, raftSeed, useSealedRound, wordMoment } from '@/kits/word-duo-kit';
import type { MomentResult, SealedHandle } from '@/kits/word-duo-kit';
import { ROUND_GRACE_MS } from '@/kits/word-play-kit';
import { CAST_MILESTONES, CATS_PER_ROUND, GAME_V, MODULE_ID, NET_CLEAR_AT, NET_MAX_BYTES, PLEA_MAX, WRAP_RETRY_MS } from './config';
import type { CatDef, PackDef } from './data/packs';
import { t } from './data/strings';
import { fitNet, tidy } from './logic/answers';
import { buildPool, drawCategories, drawLetters } from './logic/draw';
import { castSummary, nextAction, roundPhase } from './logic/phase';
import type { CastSummary, NextAction, RoundPhase } from './logic/phase';
import { keeperFeedText, needsVerdict, scoreGame, scoreRound } from './logic/score';
import type { RoundScore } from './logic/score';
import type {
  Clock, CustomCatDoc, GameDoc, GameFinal, Mark, MarksDoc, NetResult, PackId, RoundDef, RoundFacts, RoundNo, RunDoc, Setup, SheetDoc,
  Side, StarDoc, Style, Verdict,
} from './types';

export const COLL = {
  games: `${MODULE_ID}.games`,
  sealed: `${MODULE_ID}.sealed`,
  runs: `${MODULE_ID}.runs`,
  sheets: `${MODULE_ID}.sheets`,
  marks: `${MODULE_ID}.marks`,
  stars: `${MODULE_ID}.stars`,
  cats: `${MODULE_ID}.cats`,
} as const;

export const ROUND_NOS: readonly RoundNo[] = [1, 2, 3];
const sheetId = (game: string, member: string) => `${game}.${member}`;
export const runId = (game: string, n: number, member: string) => `${game}.${n}.${member}`;
export const starId = (game: string, n: number, cat: number, author: string) => `${game}.${n}.${cat}.${author}`;
type NoticeKind = 'play' | 'reveal' | 'appeal' | 'done';
/** The recipient is part of the key: clearing a key empties it from both inboxes. */
const noticeKey = (game: string, kind: NoticeKind, to: string) => `${MODULE_ID}:${game}:${kind}:${to}`;

/** The local copy has changed already; only a refused write gets here. */
const report = (what: string) => (error: unknown) => console.warn(`${MODULE_ID}: ${what}`, error);

function two(): { me: Member; partner: Member } {
  const { me, partner } = session.get();
  if (!me || !partner) throw new Error(`${MODULE_ID}: a cast needs both partners`);
  return { me, partner };
}

// ---- categories and settings ----------------------------------------------------------------------------------------

export interface PackBook {
  packs: readonly PackDef[];
  cats: Readonly<Record<PackId, readonly CatDef[]>>;
  contentVersion: number;
}
let book: Promise<PackBook> | null = null;
export function loadPacks(): Promise<PackBook> {
  book ??= import('./data/packs').then((m) => ({ packs: m.PACKS, cats: m.CATS, contentVersion: m.CONTENT_VERSION })).catch((error: unknown) => {
    book = null; // offline before it was ever fetched: the next try asks again
    throw error;
  });
  return book;
}

export function usePacks(): { book: PackBook | null; failed: boolean; retry: () => void } {
  const [state, setState] = useState<{ book: PackBook | null; failed: boolean }>({ book: null, failed: false });
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, failed: false }));
    loadPacks().then((b) => alive && setState({ book: b, failed: false }), () => alive && setState({ book: null, failed: true }));
    return () => {
      alive = false;
    };
  }, [tries]);
  return { ...state, retry: useCallback(() => setTries((n) => n + 1), []) };
}

export const PACK_IDS: readonly PackId[] = ['everyday', 'food', 'out', 'cozy', 'silly', 'words', 'us'];
const ALL_ON = Object.fromEntries(PACK_IDS.map((id) => [id, true])) as Record<PackId, boolean>;

export interface PackSettings {
  on: PackId[];
  toggle: (id: PackId) => void;
  home: boolean;
  setHome: (on: boolean) => void;
  custom: boolean;
  setCustom: (on: boolean) => void;
}
export function usePackSettings(): PackSettings {
  const [packs, setPacks] = useSpaceSetting<Partial<Record<PackId, boolean>>>(`${MODULE_ID}.packs`, ALL_ON);
  const [home, setHome] = useSpaceSetting(`${MODULE_ID}.home`, false);
  const [custom, setCustom] = useSpaceSetting(`${MODULE_ID}.custom`, true);
  return useMemo(() => {
    const picked = PACK_IDS.filter((id) => packs[id] !== false);
    const on = picked.length > 0 ? picked : [...PACK_IDS];
    return {
      on,
      toggle: (id) => {
        const next = on.includes(id) ? on.filter((x) => x !== id) : [...on, id];
        if (next.length > 0) setPacks(Object.fromEntries(PACK_IDS.map((x) => [x, next.includes(x)]))).catch(report('packs not saved'));
      },
      home, setHome: (v) => void setHome(v).catch(report('setting not saved')),
      custom, setCustom: (v) => void setCustom(v).catch(report('setting not saved')),
    };
  }, [packs, setPacks, home, setHome, custom, setCustom]);
}

export function useSetup(): [Setup, (setup: Setup) => void] {
  const [setup, save] = useMySetting<Setup>(`${MODULE_ID}.setup`, { style: 'clash', secs: 75 });
  return [setup, useCallback((next) => void save(next).catch(report('setup not saved')), [save])];
}

export function usePracticeBest(): [number, (score: number) => void] {
  const [best, save] = useMySetting(`${MODULE_ID}.practiceBest`, 0);
  return [best, useCallback((score) => void save(score).catch(report('best not saved')), [save])];
}

// ---- reading ----------------------------------------------------------------------------------------------------------

/** False until the server has been asked for a collection once (at once when offline): "missing" means missing then. */
export function useAsked(coll: string): boolean {
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    let alive = true;
    const done = () => {
      if (alive) setAsked(true);
    };
    db.load(coll).then(done, done);
    return () => {
      alive = false;
    };
  }, [coll]);
  return asked;
}

export interface Casts {
  loading: boolean;
  /** Newest first. */
  open: Doc<GameDoc>[];
  /** Newest first. */
  done: Doc<GameDoc>[];
  any: boolean;
}
const isCast = (doc: Doc<GameDoc>): boolean => Array.isArray(doc.data.rounds) && Array.isArray(doc.data.players);

export function useCasts(): Casts {
  const { docs, loading } = useCollection<GameDoc>(COLL.games);
  return useMemo(() => {
    const known = docs.filter(isCast);
    return {
      loading,
      open: known.filter((d) => d.data.status === 'open').sort((a, b) => b.data.at - a.data.at),
      done: known.filter((d) => d.data.status === 'done' && d.data.final).sort((a, b) => (b.data.doneAt ?? 0) - (a.data.doneAt ?? 0)),
      any: known.some((d) => d.data.status !== 'dropped'),
    };
  }, [docs, loading]);
}

export interface RoundView {
  n: RoundNo;
  def: RoundDef;
  facts: RoundFacts;
  phase: RoundPhase;
  /** Null until both nets can be read here. */
  score: RoundScore | null;
  handle: SealedHandle<NetResult>;
  run: RunDoc | undefined;
}
export interface CastView {
  id: string;
  game: GameDoc;
  me: Member;
  partner: Member;
  rounds: RoundView[];
  action: NextAction;
  summary: CastSummary;
  weighed: boolean;
  sheet: SheetDoc | undefined;
}
export type CastState = { status: 'loading' | 'missing' | 'newer' | 'dropped' } | { status: 'ready'; cast: CastView };

const SEALING = { sealing: 'strict', notify: false } as const;
const NO_VERDICTS = {};
const roundKey = (n: RoundNo): '1' | '2' | '3' => `${n}`;

function sideOf(played: boolean, net: readonly string[] | null, sheet: SheetDoc | undefined, n: RoundNo): Side {
  const key = roundKey(n);
  return {
    played: played || sheet?.played?.[key] !== undefined,
    net,
    verdicts: sheet?.verdicts?.[key] ?? NO_VERDICTS,
    judged: sheet?.judged?.[key] !== undefined,
    appeal: sheet?.appeals?.[key],
  };
}

function marksOf(marks: MarksDoc | undefined, n: RoundNo): Record<number, Mark> {
  const out: Record<number, Mark> = {};
  for (let cat = 0; cat < CATS_PER_ROUND; cat++) {
    const mark = marks?.m?.[`${n}.${cat}`];
    if (mark?.state) out[cat] = mark;
  }
  return out;
}

/** One cast as this phone sees it now: the document, both sheets, the marks, my runs and the three sealed rounds. */
export function useCast(id: string): CastState {
  const me = useMe();
  const partner = usePartner();
  const games = useCollection<GameDoc>(COLL.games);
  const sheets = useCollection<SheetDoc>(COLL.sheets);
  const marks = useCollection<MarksDoc>(COLL.marks);
  const runs = useCollection<RunDoc>(COLL.runs);
  const one = useSealedRound<NetResult>(MODULE_ID, `${id}.1`, SEALING);
  const second = useSealedRound<NetResult>(MODULE_ID, `${id}.2`, SEALING);
  const three = useSealedRound<NetResult>(MODULE_ID, `${id}.3`, SEALING);
  const asked = useAsked(COLL.games);
  const loading = games.loading || sheets.loading || marks.loading || runs.loading || one.round.loading;

  return useMemo((): CastState => {
    const game = games.docs.find((d) => d.id === id)?.data;
    if (!game) return { status: loading || !asked ? 'loading' : 'missing' };
    if (game.v > GAME_V) return { status: 'newer' };
    if (game.status === 'dropped') return { status: 'dropped' };
    if (loading || !partner) return { status: 'loading' };

    const mySheet = sheets.docs.find((d) => d.id === sheetId(id, me.id))?.data;
    const theirSheet = sheets.docs.find((d) => d.id === sheetId(id, partner.id))?.data;
    const marksDoc = marks.docs.find((d) => d.id === id)?.data;
    const handles = [one, second, three];
    let reachable = true;
    const rounds = ROUND_NOS.map((n, i): RoundView => {
      const handle = handles[i]!;
      const { round } = handle;
      const def = game.rounds[i]!;
      const run = runs.docs.find((d) => d.id === runId(id, n, me.id))?.data;
      const facts: RoundFacts = {
        n, letter: def.letter, marks: marksOf(marksDoc, n),
        sides: {
          [me.id]: sideOf(round.myDone, round.mine?.a ?? null, mySheet, n),
          [partner.id]: sideOf(round.theirDone, round.theirs?.a ?? null, theirSheet, n),
        },
      };
      const readable = round.mine !== null && round.theirs !== null;
      const phase = game.status === 'done' && readable
        ? 'final'
        : roundPhase({ round: facts, me: me.id, partner: partner.id, style: game.style, running: run !== undefined, reachable });
      reachable &&= facts.sides[me.id]!.played;
      return { n, def, facts, phase, handle, run, score: readable ? scoreRound(facts, game.style, [me.id, partner.id]) : null };
    });
    const weighed = mySheet?.weighed !== undefined;
    return {
      status: 'ready',
      cast: {
        id, game, me, partner, rounds, weighed, sheet: mySheet,
        action: nextAction(rounds.map((r) => r.phase), game.status, weighed),
        summary: castSummary(rounds.map((r) => r.score), [me.id, partner.id]),
      },
    };
  }, [games.docs, sheets.docs, marks.docs, runs.docs, one, second, three, loading, asked, id, me, partner]);
}

/** My standing challenges in the rounds that want an answer. */
export const challengedCount = (view: RoundView, memberId: string): number =>
  view.score?.cats.filter((c) => c.cells[memberId]!.challenged).length ?? 0;

// ---- casting ----------------------------------------------------------------------------------------------------------

export interface CastInput extends Setup {
  packs: PackId[];
  custom: boolean;
  home: boolean;
}

export async function createCast(input: CastInput): Promise<string> {
  const { me, partner } = two();
  const { cats, contentVersion } = await loadPacks();
  if (db.isLoading(COLL.cats)) await db.load(COLL.cats);
  const before = db.list<GameDoc>(COLL.games).filter(isCast).sort((a, b) => b.data.at - a.data.at);
  const id = newId();
  const seed = raftSeed(MODULE_ID, 'cast', id);
  const r = rng(seed);
  const custom = input.custom ? db.list<CustomCatDoc>(COLL.cats).filter((d) => d.data.on).map((d) => ({ id: d.id, text: d.data.text })) : [];
  const letters = drawLetters(r.fork('letters'), before[0]?.data.rounds.map((round) => round.letter));
  const rounds = drawCategories(buildPool({ cats, packs: input.packs, home: input.home, custom }), {
    letters, members: [me.name, partner.name],
    recent: before.map((d) => d.data.rounds.flatMap((round) => round.cats.map((c) => c.id))),
  }, r.fork('cats'));
  const game: GameDoc = {
    v: GAME_V, style: input.style, secs: input.secs, by: me.id, at: now(), players: [me.id, partner.id], seed, contentVersion,
    packs: input.packs, custom: input.custom, home: input.home, rounds, status: 'open',
  };
  await db.set(COLL.games, id, game);
  tell(partner, 'play', id, {
    kind: 'turn', path: `/g/${id}`,
    title: t('notice.play.title', { me: me.name }), body: t('notice.play.body', { style: t(`style.${input.style}`) }),
  });
  return id;
}

/** A letter and six categories nobody else sees. */
export async function drawPractice(settings: Pick<PackSettings, 'on' | 'home' | 'custom'>): Promise<RoundDef> {
  const { cats } = await loadPacks();
  if (db.isLoading(COLL.cats)) await db.load(COLL.cats);
  const { me, partner } = session.get();
  const custom = settings.custom ? db.list<CustomCatDoc>(COLL.cats).filter((d) => d.data.on).map((d) => ({ id: d.id, text: d.data.text })) : [];
  const members = [me?.name, partner?.name].filter((name) => name !== undefined);
  // Half the Us pack is about two people who are both here.
  const packs = partner ? settings.on : settings.on.filter((id) => id !== 'us');
  const r = rng(raftSeed(MODULE_ID, 'practice', newId()));
  const letters = drawLetters(r.fork('letters'), [], 1);
  return drawCategories(buildPool({ cats, packs: packs.length > 0 ? packs : ['everyday'], home: settings.home, custom }), { letters, recent: [], members }, r.fork('cats'))[0]!;
}

function tell(to: Member, kind: NoticeKind, game: string, n: { kind: 'turn' | 'info'; path: string; title: string; body: string }): void {
  notify.partner({ feature: MODULE_ID, key: noticeKey(game, kind, to.id), kind: n.kind, link: link(MODULE_ID, n.path), title: n.title, body: n.body })
    .catch(report('notice not sent'));
}

/** Two phones may both try; the server lets exactly one of them through, and only that one tells the partner. */
export async function wrapUp(cast: CastView): Promise<void> {
  const { id, game, me, partner, rounds } = cast;
  const final = scoreGame(rounds.map((r) => r.facts), game.style, game.players);
  let mine = false;
  await db.update<GameDoc>(COLL.games, id, (cur) => {
    mine = cur?.status === 'open';
    return mine && cur ? { ...cur, status: 'done', final, doneAt: now() } : undefined;
  });
  if (mine) {
    tell(partner, 'done', id, { kind: 'info', path: `/g/${id}`, title: t('notice.done.title'), body: t('notice.done.body', { me: me.name }) });
  }
}

export async function dropCast(cast: CastView): Promise<void> {
  await db.update<GameDoc>(COLL.games, cast.id, (cur) =>
    (cur?.status === 'open' ? { ...cur, status: 'dropped', droppedBy: cast.me.id, droppedAt: now() } : undefined));
}

// ---- playing a round ---------------------------------------------------------------------------------------------------

/** Rounds whose net is on its way: from here on no draft may be written, or a late one would bring the run back. */
const closing = new Map<string, Promise<void>>();

/** The clock this round has for me: calm mode takes it away in Same Net, where that costs nobody anything. */
export const mySecs = (game: GameDoc, calm: boolean): Clock => (calm && game.style === 'net' ? 0 : game.secs);

export function startRound(cast: CastView, n: RoundNo, secs: Clock): void {
  const id = runId(cast.id, n, cast.me.id);
  if (db.get(COLL.runs, id)) return;
  const at = now();
  const run: RunDoc = {
    v: 1, game: cast.id, round: n, startedAt: at, endsAt: secs > 0 ? at + secs * 1000 : 0, draft: Array<string>(CATS_PER_ROUND).fill(''), at,
  };
  db.set(COLL.runs, id, run, { private: true }).catch(report('run not stored'));
}

export function saveDraft(cast: CastView, n: RoundNo, draft: readonly string[]): void {
  const id = runId(cast.id, n, cast.me.id);
  if (closing.has(id) || !db.get(COLL.runs, id)) return;
  db.merge(COLL.runs, id, { draft: [...draft], at: now() }, { private: true }).catch(report('draft not stored'));
}

const stamp = (cast: CastView, patch: Partial<SheetDoc>): Promise<unknown> =>
  db.merge(COLL.sheets, sheetId(cast.id, cast.me.id), { v: 1, game: cast.id, by: cast.me.id, ...patch });

/** Seals my net (spec 4.4). A second call for the same round waits for the first. */
export function reelIn(cast: CastView, view: RoundView, drafts: readonly string[]): Promise<void> {
  const id = runId(cast.id, view.n, cast.me.id);
  let going = closing.get(id);
  if (!going) {
    going = seal(cast, view, drafts, id);
    closing.set(id, going);
    going.catch(() => closing.delete(id)); // it can be tried again, and the draft is still there
  }
  return going;
}

async function seal(cast: CastView, { n, handle, run }: RoundView, drafts: readonly string[], id: string): Promise<void> {
  const { me, partner } = cast;
  const a = fitNet(drafts.map((text) => tidy(text)), NET_MAX_BYTES - 60);
  const startedAt = run?.startedAt ?? now();
  const spent = Math.max(0, now() - startedAt);
  const net: NetResult = { a, ms: run && run.endsAt > 0 ? Math.min(spent, run.endsAt - startedAt) : spent, n: a.filter((text) => text !== '').length };
  let completedPair = false;
  try {
    ({ completedPair } = await handle.submit(net));
  } catch (error) {
    // Another device of mine, or the sweep, got there first.
    if (!(error instanceof DuoError && error.code === 'already-submitted')) throw error;
  }
  await stamp(cast, { played: { [roundKey(n)]: now() } });
  await db.del(COLL.runs, id);
  notify.clear(noticeKey(cast.id, 'play', me.id), { who: 'me' }).catch(report('notice not cleared'));
  if (completedPair) {
    tell(partner, 'reveal', cast.id, { kind: 'info', path: `/g/${cast.id}/r/${n}`, title: t('notice.reveal.title'), body: t('notice.reveal.body', { n, me: me.name }) });
  }
}

// ---- judging -----------------------------------------------------------------------------------------------------------

export function setVerdict(cast: CastView, n: RoundNo, cat: number, verdict: Verdict): void {
  stamp(cast, { verdicts: { [roundKey(n)]: { [cat]: verdict } } }).catch(report('verdict not stored'));
}

export function lockVerdicts(cast: CastView, view: RoundView): void {
  const { me, partner, id } = cast;
  const { n, facts, score } = view;
  stamp(cast, { judged: { [roundKey(n)]: now() } }).catch(report('verdicts not locked'));
  const k = score?.cats.filter((c) => needsVerdict(c, partner.id) && facts.sides[me.id]!.verdicts[c.cat] === 'really').length ?? 0;
  if (k > 0) {
    tell(partner, 'appeal', id, { kind: 'turn', path: `/g/${id}/r/${n}`, title: t('notice.appeal.title', { me: me.name }), body: t('notice.appeal.body', { k, n }) });
  }
}

export function setMark(cast: CastView, n: RoundNo, cat: number, state: Mark['state']): void {
  db.merge(COLL.marks, cast.id, { v: 1, m: { [`${n}.${cat}`]: { state, by: cast.me.id, at: now() } } }).catch(report('mark not stored'));
}

export function undoMark(cast: CastView, n: RoundNo, cat: number): void {
  db.merge(COLL.marks, cast.id, { m: { [`${n}.${cat}`]: { undoneBy: cast.me.id, undoneAt: now() } } }).catch(report('mark not undone'));
}

/** `cat` -1 lets the challenges go. A choice is final. */
export function answerChallenge(cast: CastView, view: RoundView, cat: number, plea = ''): void {
  if (view.facts.sides[cast.me.id]!.appeal) return;
  const note = tidy(plea, PLEA_MAX);
  stamp(cast, { appeals: { [roundKey(view.n)]: { cat, at: now(), ...(note && cat >= 0 ? { note } : {}) } } }).catch(report('appeal not stored'));
}

// ---- weighing ----------------------------------------------------------------------------------------------------------

/** What the last weighing on this phone paid, for the Finale's first view. */
const haul = new Map<string, MomentResult>();
export const haulOf = (gameId: string): MomentResult | undefined => haul.get(gameId);
export const forgetHaul = (gameId: string): boolean => haul.delete(gameId);

/** Where a cast stands among all finished ones, the same on both phones whenever they look. */
export function castNumber(done: readonly Doc<GameDoc>[], id: string): number {
  return [...done]
    .sort((a, b) => (a.data.doneAt ?? 0) - (b.data.doneAt ?? 0) || (a.id < b.id ? -1 : 1))
    .findIndex((d) => d.id === id) + 1;
}

/** Asks for the rewards of a finished cast. Every call carries its own reference, so asking twice pays once. */
export async function weigh(cast: CastView, done: readonly Doc<GameDoc>[]): Promise<void> {
  const { id, game, me, partner } = cast;
  const { final, doneAt } = game;
  if (!final || !doneAt) return;
  const at = doneAt;
  const here = link(MODULE_ID, `/g/${id}`);
  const results: MomentResult[] = [];
  const say = async (event: Parameters<typeof wordMoment>[1]) => {
    results.push(await wordMoment(MODULE_ID, event));
  };
  const mine = final.totals[me.id] ?? 0;
  const versus = game.style === 'clash';
  const outcome = versus
    ? final.winner === 'draw' ? 'draw' : final.winner === me.id ? 'win' : 'loss'
    : final.matches >= NET_CLEAR_AT ? 'clear' : 'miss';
  await say({
    type: 'finished', ref: id, mode: versus ? 'versus' : 'coop', outcome, at,
    score: versus ? mine : mine + (final.totals[partner.id] ?? 0),
  });
  // A draw and a clear bring the kit's shared reward with them.
  if (outcome !== 'draw' && outcome !== 'clear') await say({ type: 'together', ref: `day.${raftDayKey(at)}`, reason: 'cast', at });
  await say({ type: 'best', key: game.style, value: versus ? mine : final.matches, higherIsBetter: true });
  for (const n of final.sweeps) {
    await say({ type: 'milestone', key: `sweep.${id}.${n}`, feedText: t(`feed.sweep.${game.style}`), link: here, icon: '🎣', together: true });
  }
  const count = castNumber(done, id);
  if (CAST_MILESTONES.includes(count)) {
    await say({ type: 'milestone', key: `casts.${count}`, feedText: t('feed.casts', { n: count }), link: here, icon: '🎣', together: true });
  }
  haul.set(id, results.reduce((sum, r) => ({ shells: sum.shells + r.shells, pearls: sum.pearls + r.pearls, xp: sum.xp + r.xp, improved: sum.improved || r.improved })));
  await stamp(cast, { weighed: now() });
  notify.clear(noticeKey(id, 'done', me.id), { who: 'me' }).catch(report('notice not cleared'));
}

// ---- keepers and our own categories ---------------------------------------------------------------------------------------

export function useStars(): { stars: Doc<StarDoc>[]; ids: ReadonlySet<string>; loading: boolean } {
  const { docs, loading } = useCollection<StarDoc>(COLL.stars);
  return useMemo(() => ({
    loading, ids: new Set(docs.map((d) => d.id)), stars: [...docs].sort((a, b) => b.data.at - a.data.at),
  }), [docs, loading]);
}

/** Returns whether the answer is a keeper now. */
export function toggleStar(cast: CastView, view: RoundView, cat: number, author: string): boolean {
  const id = starId(cast.id, view.n, cat, author);
  if (db.get(COLL.stars, id)) {
    removeStar(id);
    return false;
  }
  const star: StarDoc = {
    v: 1, game: cast.id, round: view.n, cat, catText: view.def.cats[cat]!.text, letter: view.def.letter,
    answer: view.score?.cats[cat]?.cells[author]?.text ?? '', author, by: cast.me.id, at: now(),
  };
  db.set(COLL.stars, id, star).catch(report('keeper not stored'));
  return true;
}
export function removeStar(id: string): void {
  db.del(COLL.stars, id).catch(report('keeper not removed'));
}
export async function postKeeper(star: Doc<StarDoc>): Promise<void> {
  await wordMoment(MODULE_ID, {
    type: 'milestone', key: `keeper.${star.id}`, feedText: keeperFeedText(star.data), link: link(MODULE_ID, '/keepers'), icon: '⭐', together: false,
  });
  await db.merge(COLL.stars, star.id, { posted: now() });
}

export function useCustomCats(): { cats: Doc<CustomCatDoc>[]; on: number; loading: boolean } {
  const { docs, loading } = useCollection<CustomCatDoc>(COLL.cats);
  return useMemo(() => ({
    loading, on: docs.filter((d) => d.data.on).length, cats: [...docs].sort((a, b) => b.data.at - a.data.at),
  }), [docs, loading]);
}
export function addCustom(text: string): void {
  const { me } = session.get();
  if (!me) return;
  const cat: CustomCatDoc = { v: 1, text, by: me.id, at: now(), on: true };
  db.set(COLL.cats, newId(), cat).catch(report('category not stored'));
}
export function editCustom(id: string, patch: Partial<Pick<CustomCatDoc, 'text' | 'on'>>): void {
  db.merge(COLL.cats, id, { ...patch, ...(patch.text === undefined ? {} : { editedAt: now() }) }).catch(report('category not changed'));
}
export function removeCustom(id: string): void {
  db.del(COLL.cats, id).catch(report('category not removed'));
}

// ---- the tally ---------------------------------------------------------------------------------------------------------

export interface Tally {
  casts: number;
  matches: number;
  sweeps: number;
  bestNet: number | null;
  bestClash: number | null;
  reallys: Record<string, number>;
  appeals: Record<string, number>;
}
/** Derived from finished casts, so both phones always agree. `meId`: whose best Clash total to show. */
export function tallyOf(done: readonly { data: Pick<GameDoc, 'style' | 'final'> }[], meId: string): Tally {
  const finals = done.flatMap(({ data }) => (data.final ? [{ style: data.style, final: data.final }] : []));
  const sum = (pick: (f: GameFinal) => number) => finals.reduce((n, { final }) => n + pick(final), 0);
  const perMember = (pick: (f: GameFinal) => Record<string, number>) => {
    const out: Record<string, number> = {};
    for (const { final } of finals) for (const [id, n] of Object.entries(pick(final))) out[id] = (out[id] ?? 0) + n;
    return out;
  };
  const best = (style: Style, pick: (f: GameFinal) => number) => {
    const values = finals.filter((f) => f.style === style).map((f) => pick(f.final));
    return values.length > 0 ? Math.max(...values) : null;
  };
  return {
    casts: finals.length, matches: sum((f) => f.matches), sweeps: sum((f) => f.sweeps.length),
    bestNet: best('net', (f) => f.matches), bestClash: best('clash', (f) => f.totals[meId] ?? 0),
    reallys: perMember((f) => f.reallys), appeals: perMember((f) => f.appeals),
  };
}

// ---- what happens by itself --------------------------------------------------------------------------------------------

/**
 * Background work for one open cast (spec 4.4 and 4.11): hand in a round whose clock ran out while nobody was looking,
 * repair a stamp the app never got to write, wrap up when all three rounds are final, and tidy my inbox.
 */
export function useCastKeeping(state: CastState): void {
  const { online } = useConnection();
  const { items, dismiss } = useInbox();
  const asked = [useAsked(COLL.sealed), useAsked(COLL.sheets), useAsked(COLL.marks), useAsked(COLL.runs)].every(Boolean);
  const cast = state.status === 'ready' ? state.cast : null;
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!cast || cast.game.status !== 'open') return;
    let next = Infinity;
    for (const view of cast.rounds) {
      const { run, n, handle } = view;
      const id = runId(cast.id, n, cast.me.id);
      if (closing.has(id)) continue;
      if (handle.round.myDone) {
        if (cast.sheet?.played?.[roundKey(n)] === undefined) stamp(cast, { played: { [roundKey(n)]: now() } }).catch(report('round not stamped'));
        if (run) db.del(COLL.runs, id).catch(report('run not cleared'));
      } else if (run && run.endsAt > 0) {
        const wait = run.endsAt + ROUND_GRACE_MS - now();
        if (wait < 0) reelIn(cast, view, run.draft).catch(report('round not handed in'));
        else next = Math.min(next, wait);
      }
    }
    if (next === Infinity) return;
    const timer = setTimeout(() => setTick((n) => n + 1), next + 50);
    return () => clearTimeout(timer);
  }, [cast, tick]);

  const over = cast?.game.status === 'open' && cast.rounds.every((r) => r.phase === 'final');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!cast || !over || !online) return;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let left = false;
    wrapUp(cast).catch((error: unknown) => {
      report('cast not wrapped up')(error);
      if (!left) retry = setTimeout(() => setAttempt((n) => n + 1), WRAP_RETRY_MS);
    });
    return () => {
      left = true;
      clearTimeout(retry);
    };
    // Once per arrival at "all final", again when the connection returns, and after a try that got no answer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over, online, attempt]);

  useEffect(() => {
    if (!cast || !asked) return;
    const phases = cast.rounds.map((r) => r.phase);
    const spent: Record<NoticeKind, boolean> = {
      play: cast.rounds.some((r) => r.facts.sides[cast.me.id]!.played),
      reveal: !phases.some((p) => p === 'reveal' || p === 'opening') && cast.rounds.some((r) => r.facts.sides[cast.me.id]!.judged),
      appeal: !phases.includes('appeal') && cast.rounds.some((r) => r.facts.sides[cast.me.id]!.judged && r.facts.sides[cast.partner.id]!.judged),
      done: cast.weighed,
    };
    for (const item of items) {
      const kind = (Object.keys(spent) as NoticeKind[]).find((k) => item.key === noticeKey(cast.id, k, cast.me.id));
      if (kind && spent[kind]) dismiss(item.id).catch(report('notice not cleared'));
    }
  }, [cast, asked, items, dismiss]);
}
