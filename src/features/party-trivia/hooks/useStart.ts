// Starting games. Each action deals, writes and opens; the button that was tapped shows it is busy.
import { useState } from 'react';
import { roomCollection, createRoom, type RoomData } from '@/core/live';
import { useNav } from '@/core/nav';
import { OfflineError, db, newId, now, useConnection, useMe, usePartner, useSpace } from '@/core/sdk';
import { day } from '@/core/services';
import { toast } from '@/core/ui';
import { PartyError, createSession, notifyPartner } from '@/kits/party-play-kit';
import { CLIMB, DUEL_PATTERN, MAX_CLIMBS, MAX_LEGS, MODULE_ID, type Pace } from '../config';
import { BANK_REV, loadBank } from '../content';
import { pickDaily } from '../logic/daily';
import { NoQuestions } from '../logic/draw';
import { newDuelRoom } from '../logic/duel';
import { seatsOf } from '../logic/score';
import { toStep } from '../logic/step';
import type { CategoryId, DailyConfig, DuelConfig, RoomState, StepItem } from '../logic/types';
import { later } from './quiet';
import type { Bank } from './useBank';
import { dailyId, type Trivia } from './useTriviaSessions';

export type Starting = 'daily' | 'leg' | 'climb' | 'live' | null;

const NEEDS_NET = 'That one needs a connection. Try again in a moment.';
function explain(error: unknown): string {
  if (error instanceof NoQuestions) return error.message;
  if (error instanceof OfflineError || (error instanceof PartyError && error.code === 'offline')) return NEEDS_NET;
  if (error instanceof PartyError && error.code === 'bank-full') return 'Three games are already afloat. Finish one and this door opens again.';
  console.error(`[${MODULE_ID}] could not start a game`, error);
  return 'That did not start. Give it another try.';
}

/** Eight questions for both of us: seven categories where possible, then the tide-breaker. */
export async function dealLeg(bank: Pick<Bank, 'draw'>, seed: string): Promise<StepItem[]> {
  const steps: StepItem[] = [];
  const used: CategoryId[] = [];
  for (const tier of DUEL_PATTERN) {
    const item = await bank.draw({ tier, avoid: used, seed });
    used.push(item.cat);
    steps.push(item);
  }
  steps.push(await bank.draw({ tier: 'n', seed }));
  return steps;
}

export async function createLeg(bank: Pick<Bank, 'draw'>): Promise<string> {
  const seed = newId();
  const steps = await dealLeg(bank, seed);
  const session = await createSession<DuelConfig, StepItem>({
    moduleId: MODULE_ID, mode: 'duel', pace: 'async', reveal: 'per-session', autoNotify: false, seed,
    config: { v: 1, bank: BANK_REV }, steps,
  });
  return session.id;
}

export async function createLiveRoom(me: string, partner: string, pace: Pace): Promise<string> {
  const id = `duel-${newId()}`;
  const state = newDuelRoom({ seats: seatsOf(me, partner), createdBy: me, at: now(), pace, seed: id });
  await db.set<RoomData<RoomState>>(roomCollection(MODULE_ID), id, createRoom<RoomState>(state));
  // A notice is a courtesy: the room shows in the partner's lobby either way.
  void notifyPartner({ id, moduleId: MODULE_ID }, 'invite', 'A live Duel is set up in Trivia Tides.').catch(later('the invite'));
  return id;
}

export function useStart(trivia: Trivia, bank: Bank) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const space = useSpace();
  const { online } = useConnection();
  const [starting, setStarting] = useState<Starting>(null);

  const run = async (what: Exclude<Starting, null>, job: () => Promise<string | null>, replace = false): Promise<boolean> => {
    if (starting) return false;
    setStarting(what);
    try {
      const path = await job();
      if (path) nav.go(path, { replace });
      return path !== null;
    } catch (error) {
      toast(explain(error));
      return false;
    } finally {
      setStarting(null);
    }
  };

  /** Replacing means this came from a link that is no place to stay: when it cannot open, the lobby does. */
  const openDaily = (replace = false): Promise<boolean> => run('daily', async () => {
    const dayKey = day.today();
    const id = dailyId(dayKey);
    if (trivia.daily?.id === id) return `/s/${id}`;
    if (!online) {
      toast("Today's six will open when you're back online.");
      return null;
    }
    await trivia.tidy();
    const dayIndex = Math.max(0, day.diff(day.key(space.createdAt), dayKey));
    const steps = pickDaily(await loadBank(), space.id, dayIndex).map((item) => toStep(item, `${space.id}:${dayKey}`));
    await createSession<DailyConfig, StepItem>({
      id, moduleId: MODULE_ID, mode: 'daily', pace: 'async', reveal: 'per-session', autoNotify: false,
      config: { v: 1, day: dayKey, bank: BANK_REV }, steps,
    });
    return `/s/${id}`;
  }, replace);

  const startLeg = (): Promise<boolean> => run('leg', async () => {
    const [mine] = trivia.buckets.myLegs;
    if (mine && trivia.buckets.myLegs.length >= MAX_LEGS) return `/s/${mine}`;
    return `/s/${await createLeg(bank)}`;
  });

  const startClimb = (): Promise<boolean> => run('climb', async () => {
    if (trivia.climbs.length >= MAX_CLIMBS) return `/climb/m/${trivia.climbs[0]!.id}`;
    const id = await newClimb(trivia.matches, bank);
    return id ? `/climb/m/${id}` : null;
  });

  const startLive = (pace: Pace): Promise<boolean> => run('live', async () => {
    if (trivia.liveRoom) return `/r/${trivia.liveRoom}`;
    if (!partner) return null;
    return `/r/${await createLiveRoom(me.id, partner.id, pace)}`;
  });

  return { starting, openDaily, startLeg, startClimb, startLive };
}

/** A fresh climb with a freshly drawn first question; null when the Match kit could not start it. */
export async function newClimb(matches: Trivia['matches'], bank: Pick<Bank, 'draw'>): Promise<string | null> {
  const first = await bank.draw({ tier: CLIMB.tiers[0]!, seed: newId() });
  const id = await matches.create({ vs: 'partner', first: 'random', config: { cfg: CLIMB, first } });
  if (!id) toast(NEEDS_NET);
  return id;
}
