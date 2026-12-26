// Opens my sealed sets when they are due and pays the Pearl of an opened round (spec 4.5). Safe to run at any time,
// on both phones, as often as anyone likes: ids and keys are fixed, and runs wait for each other.
import { OfflineError, ApiError, db, session } from '@/core/sdk';
import { activity, notify, rewards } from '@/core/services';
import { link } from '@/core/nav';
import { ROUNDS, revealsDue, roundState } from './logic/rounds';
import { tidesKey } from './logic/show';
import { listSets, splitSets } from './rows';
import type { Round } from './types';

const ID = 'pet-journal';
export interface SettleInput { now: number; paidRound: Round; setPaidRound(round: Round): Promise<void> }

const paidHere = new Set<Round>();
/** Whether this phone paid out the Pearl of a round since the app was opened: the reveal then shows it. */
export const pearlCameHere = (round: Round): boolean => paidHere.has(round);

const warn = (error: unknown): void => console.warn(`[${ID}] settle`, error);
const expected = (error: unknown): boolean => error instanceof OfflineError || (error instanceof ApiError && error.code === 'not_found');

async function openDue(at: number): Promise<void> {
  const { me, partner } = session.get();
  if (!me || !partner) return; // nobody to open it for
  const { mine, theirs } = splitSets(listSets(), me.id);
  for (const id of revealsDue(mine, theirs, at)) {
    const row = mine.find((m) => m.id === id);
    try {
      await db.reveal(ROUNDS, id);
    } catch (error) {
      if (!expected(error)) warn(error);
      continue; // the next run tries again
    }
    if (row && !theirs.some((t) => t.round === row.round)) {
      await notify.partner({
        feature: ID, kind: 'gift', title: `${me.name}’s three good tides are ready to read`,
        link: link(ID, `/tides/${row.round}`), key: tidesKey(row.round),
      });
    }
  }
}

async function payDue({ paidRound, setPaidRound }: SettleInput): Promise<void> {
  const { me, partner } = session.get();
  if (!me || !partner) return;
  const { mine, theirs } = splitSets(listSets(), me.id);
  const due = mine
    .filter((m) => m.round > paidRound && !m.pending && roundState(m, theirs.find((t) => t.round === m.round)) === 'both-open')
    .slice(0, 2)
    .map((m) => m.round)
    .reverse();
  for (const round of due) {
    if (paidHere.has(round)) continue;
    const key = tidesKey(round);
    const receipt = await rewards.grant({ feature: ID, reason: 'Three Good Tides', pearls: 1, key, quiet: true });
    if (!receipt.duplicate) paidHere.add(round);
    await activity.post({ feature: ID, text: 'opened Three Good Tides', icon: '🌾', together: true, link: link(ID, `/tides/${round}`), key });
  }
  const last = due.at(-1);
  if (last) await setPaidRound(last);
}

let queue: Promise<void> = Promise.resolve();
export function settleRounds(input: SettleInput): Promise<void> {
  queue = queue.then(async () => {
    await db.load(ROUNDS);
    await openDue(input.now);
    await payDue(input);
  }).catch(warn);
  return queue;
}
