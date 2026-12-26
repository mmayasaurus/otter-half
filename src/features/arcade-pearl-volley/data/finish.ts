// Everything a finished match sets off (spec section 7), in one place. Every call carries a key, so both phones may
// report the same match and a retry pays nothing twice.
import { activity, day, stats } from '@/core/services';
import { recordOutcome, rewardMoment, submitCoopRecord, type ComfortLevel, type RewardGrant } from '@/kits/arcade-kit';
import { GAME, copy } from '../content/copy';
import { COOP_WIN_AT, MILESTONES } from '../logic/tuning';
import { other, type ModeId, type Seat } from '../logic/types';
import { keepMatch } from './matches';

export interface Players {
  me: string;
  /** null: a guest, or nobody to share this with yet. */
  partner: string | null;
  mySeat: Seat;
}

export interface Ended {
  mode: ModeId;
  key: string;
  players: Players;
  score: readonly [number, number];
  winner: Seat | null;
  /** The longest rally; in Keep it up, the run itself. */
  longest: number;
  /** The level Pebble played at. */
  level?: ComfortLevel;
  /** The joint record of this mode before the run. */
  bestBefore?: number;
}

export interface Paid {
  grants: RewardGrant[];
  /** Something could not be written down; the result still stands on this phone. */
  trouble: boolean;
}

export type Report =
  | { t: 'outcome'; kind: 'versus' | 'coop'; winner?: string }
  | { t: 'match'; status: 'finished' }
  | { t: 'stats'; result: 'win' | 'loss' | 'done'; vs: 'partner' | 'ai' | 'solo'; mode: string; score?: number }
  | { t: 'record'; mode: 'rally' | 'rally-live'; n: number }
  | { t: 'reward'; moment: 'versus.played' | 'coop.win' | 'coop.milestone' | 'run.first-of-day'; key?: string; big?: boolean }
  | { t: 'feed'; text: string; key: string };

/** Pure: what there is to report, in order. */
export function plan(e: Ended, today: string): Report[] {
  const { players: { me, partner, mySeat } } = e;
  const won = e.winner === mySeat;
  if (e.mode === 'pebble') {
    return [
      { t: 'stats', result: won ? 'win' : 'loss', vs: 'ai', mode: `pebble-${e.level ?? 'rolling'}` },
      { t: 'reward', moment: 'run.first-of-day' },
    ];
  }
  const together = e.mode === 'rally' || e.mode === 'rally-live';
  if (together && e.longest < 1) return [];
  if (!partner) return [{ t: 'stats', result: 'done', vs: 'solo', mode: 'guest' }];
  if (e.mode === 'rally' || e.mode === 'rally-live') {
    const n = e.longest;
    return [
      { t: 'outcome', kind: 'coop' },
      { t: 'stats', result: 'done', vs: 'partner', mode: e.mode, score: n },
      { t: 'record', mode: e.mode, n },
      ...(n >= COOP_WIN_AT ? [{ t: 'reward', moment: 'coop.win', key: `${GAME}:${today}` } as const] : []),
      ...MILESTONES.filter((m) => n >= m).map((m) => ({ t: 'reward', moment: 'coop.milestone', key: `rally:${m}`, big: m >= 100 }) as const),
      ...(n >= 10 && n > (e.bestBefore ?? 0) ? [{ t: 'feed', text: copy.feed.rally(n), key: `${GAME}:rally:${e.mode}:${n}` } as const] : []),
    ];
  }
  const high = Math.max(...e.score);
  const low = Math.min(...e.score);
  return [
    { t: 'outcome', kind: 'versus', winner: won ? me : partner },
    { t: 'match', status: 'finished' },
    { t: 'stats', result: won ? 'win' : 'loss', vs: 'partner', mode: e.mode },
    { t: 'reward', moment: 'versus.played', key: e.key },
    { t: 'feed', text: copy.feed.match(`${high}–${low}`), key: `ak:feed:${GAME}:${today}` },
  ];
}

const scoreOf = (e: Ended, partner: string): Record<string, number> => {
  const { me, mySeat } = e.players;
  return { [me]: e.score[mySeat], [partner]: e.score[other(mySeat)] };
};

async function run(report: Report, e: Ended): Promise<RewardGrant[]> {
  const { me, partner } = e.players;
  switch (report.t) {
    case 'outcome':
      await recordOutcome({ gameId: GAME, kind: report.kind, key: e.key, ...(report.winner ? { winner: report.winner } : {}) });
      return [];
    case 'match':
      if (partner && (e.mode === 'sofa' || e.mode === 'live')) {
        await keepMatch(e.key, {
          mode: e.mode, status: 'finished', score: scoreOf(e, partner), winner: e.winner === e.players.mySeat ? me : partner, longest: e.longest,
        });
      }
      return [];
    case 'stats':
      await stats.record(GAME, { result: report.result, vs: report.vs, mode: report.mode, key: e.key, ...(report.score === undefined ? {} : { score: report.score }) });
      return [];
    case 'record':
      await submitCoopRecord(GAME, report.mode, report.n, 'higher');
      return [];
    case 'reward':
      return rewardMoment(report.moment, { gameId: GAME, ...(report.key ? { key: report.key } : {}), ...(report.big ? { big: true } : {}) });
    case 'feed':
      await activity.post({ feature: GAME, text: report.text, key: report.key, together: true });
      return [];
  }
}

const running = new Map<string, Promise<Paid>>();

/** Report a finished match. One refusal does not keep the rest from being written. */
export function finish(e: Ended): Promise<Paid> {
  const known = running.get(e.key);
  if (known) return known;
  const work = (async (): Promise<Paid> => {
    const paid: Paid = { grants: [], trouble: false };
    for (const report of plan(e, day.today())) {
      try {
        paid.grants.push(...(await run(report, e)));
      } catch (error) {
        paid.trouble = true;
        console.warn(`${GAME}: could not report ${report.t}`, error);
      }
    }
    return paid;
  })();
  running.set(e.key, work);
  return work;
}

/** A two-phone match that somebody had to leave: the score is kept, and nothing else happens. */
export async function leaveUnfinished(e: Pick<Ended, 'key' | 'players' | 'score' | 'longest'>): Promise<void> {
  const { me, partner, mySeat } = e.players;
  if (!partner) return;
  await keepMatch(e.key, {
    mode: 'live', status: 'unfinished', winner: null, longest: e.longest,
    score: { [me]: e.score[mySeat], [partner]: e.score[other(mySeat)] },
  });
}
