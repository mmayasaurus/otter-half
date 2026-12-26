// Which jobs are on the slate. Pure: the day, the pool and what counts are handed in.
import { pickWeighted, rollKey } from '@/kits/rpg-engine';
import type { Id, MemberId } from '@/kits/rpg-engine';
import type { BoardDoc, DayKey, Job, JobGoal, JobSlot, PairDoc } from './model';

export const PER_DAY = 3;
export const BANK = 9;
export const RECENT = 12;
export const PAIR_RECENT = 6;
const PAGE = 3;
const MAX_DAYS = 3;

export interface DrawCtx {
  seed: string; today: DayKey; startOfToday: number;
  /** Calendar days from a to b. */
  diff(a: DayKey, b: DayKey): number;
  chapterIndex: number;
  /** Every known job; the rules pick from it. */
  jobs: readonly Job[];
  countable(job: Job): boolean;
  needsPartner(job: Job): boolean;
  /** There is a partner with a Tender who is about. */
  partnerPlays: boolean;
  /** Present value of the counter behind a goal, for goals that count from one. */
  counterOf(goal: JobGoal): number | undefined;
}

const HOME = new Set<JobGoal['k']>(['gift', 'waymark', 'errand', 'upgrade', 'craft', 'cook', 'fish']);
export const isHome = (job: Pick<Job, 'goal'>): boolean => HOME.has(job.goal.k);

const byId = (a: Job, b: Job): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const open = (ctx: DrawCtx, pair: boolean): Job[] => ctx.jobs.filter((j) => j.pair === pair && !j.gone && j.minChapter <= ctx.chapterIndex
  && ctx.countable(j) && (ctx.partnerPlays || !ctx.needsPartner(j))).sort(byId);

/** Takes `ids` out of the pool, then puts the oldest back until `least` are left to choose from. */
function rested(pool: readonly Job[], ids: readonly Id[], least: number): Job[] {
  const skip = new Set(ids);
  const left = pool.filter((j) => !skip.has(j.id));
  // an id drawn twice counts as old as its last time
  for (const id of ids.filter((x, i) => ids.lastIndexOf(x) === i)) {
    if (left.length >= least) break;
    const job = pool.find((j) => j.id === id);
    if (job) left.push(job);
  }
  return left.sort(byId);
}

/** A page of three has a job for home and a job for the trail, and asks nothing twice. The last rule gives way first. */
function varied(pool: Job[], page: readonly Job[], slot: number): Job[] {
  const kinds = new Set(page.map((j) => j.goal.k));
  const fresh = pool.filter((j) => !kinds.has(j.goal.k));
  const base = fresh.length ? fresh : pool;
  if (slot !== PAGE - 1) return base;
  const lacksHome = !page.some(isHome);
  const lacksTrail = page.every(isHome);
  const even = lacksHome || lacksTrail ? base.filter((j) => isHome(j) === lacksHome) : base;
  return even.length ? even : base;
}

export function drawJob(board: BoardDoc, ctx: DrawCtx): Job | undefined {
  const onBoard = new Set(board.jobs.map((s) => s.jobId));
  const pool = open(ctx, false).filter((j) => !onBoard.has(j.id));
  if (!pool.length) return undefined;
  const slot = (board.seq - 1) % PAGE;
  const page = (slot ? board.recent.slice(-slot) : []).flatMap((id) => ctx.jobs.find((j) => j.id === id) ?? []);
  const swapped = (board.swaps ?? []).filter((s) => board.seq - s.seq <= RECENT).map((s) => s.id);
  const resting = [...board.recent, ...swapped];
  return pickWeighted(ctx.seed, rollKey('job', board.memberId, board.seq, 'solo', 'pick'), varied(rested(pool, resting, 3), page, slot));
}

function slotFor(job: Job, seq: number, ctx: DrawCtx): JobSlot {
  const base = ctx.counterOf(job.goal);
  return { seq, jobId: job.id, day: ctx.today, since: ctx.startOfToday, ...(base === undefined ? {} : { base }) };
}
function put(board: BoardDoc, job: Job, ctx: DrawCtx): BoardDoc {
  return {
    ...board, seq: board.seq + 1, jobs: [...board.jobs, slotFor(job, board.seq, ctx)], recent: [...board.recent, job.id].slice(-RECENT),
  };
}

export const newBoard = (memberId: MemberId, day: DayKey, seq = 1): BoardDoc =>
  ({ v: 1, memberId, day, seq, jobs: [], recent: [], filed: 0, pairSeen: 0, hint: 0 });

/** The board as it is today. The same object when there is nothing to add. */
export function topUp(board: BoardDoc | undefined, memberId: MemberId, ctx: DrawCtx, firstSeq = 1): BoardDoc {
  const away = board ? ctx.diff(board.day, ctx.today) : 1;
  if (board && away <= 0) return board;
  let next: BoardDoc = { ...(board ?? newBoard(memberId, ctx.today, firstSeq)), day: ctx.today };
  const add = Math.min(PER_DAY * Math.min(MAX_DAYS, away), BANK - next.jobs.length);
  for (let i = 0; i < add; i++) {
    const job = drawJob(next, ctx);
    if (!job) break;
    next = put(next, job, ctx);
  }
  return next;
}

/** One a day. `null` when there is nothing to change. */
export function swapJob(board: BoardDoc, seq: number, ctx: DrawCtx): BoardDoc | null {
  const gone = board.jobs.find((s) => s.seq === seq);
  if (!gone || board.swapDay === ctx.today) return null;
  const swaps = [...(board.swaps ?? []).filter((s) => board.seq - s.seq <= RECENT), { id: gone.jobId, seq: board.seq }];
  const without: BoardDoc = { ...board, swapDay: ctx.today, swaps };
  // the job itself stays "on the board" while the new one is picked, so it cannot come straight back
  const job = drawJob(without, ctx);
  if (!job) return null;
  const next = put(without, job, ctx);
  return { ...next, jobs: next.jobs.filter((s) => s.seq !== seq) };
}

export function fileJobs(board: BoardDoc, seqs: readonly number[]): BoardDoc | null {
  const jobs = board.jobs.filter((s) => !seqs.includes(s.seq));
  const n = board.jobs.length - jobs.length;
  return n ? { ...board, jobs, filed: board.filed + n } : null;
}

/** The next pair form. `undefined` when no pair job can be counted. */
export function drawPair(prev: PairDoc | undefined, ctx: DrawCtx): PairDoc | undefined {
  const n = (prev?.n ?? 0) + 1;
  const pool = open(ctx, true);
  if (!pool.length) return undefined;
  const recent = prev?.recent ?? [];
  const job = pickWeighted(ctx.seed, rollKey('job', 'pair', n, 'party', 'pick'), rested(pool, recent, 1));
  const base = ctx.counterOf(job.goal);
  return {
    v: 1, n, jobId: job.id, since: ctx.startOfToday, ...(base === undefined ? {} : { base }), recent: [...recent, job.id].slice(-PAIR_RECENT), filed: null,
  };
}
