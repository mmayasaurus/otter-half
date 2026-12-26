// Today's six for this Raft: the same on both phones, with or without a connection.
import { day } from '@/core/services';
import { createSession } from '@/kits/party-play-kit';
import { MODULE_ID } from '../config';
import { BANK_REV, loadBank } from '../content';
import { pickDaily } from '../logic/daily';
import { toStep } from '../logic/step';
import type { DailyConfig, StepItem } from '../logic/types';
import { dailyId } from './useTriviaSessions';

export async function dailySteps(space: { id: string; createdAt: number }, dayKey: string): Promise<StepItem[]> {
  const dayIndex = Math.max(0, day.diff(day.key(space.createdAt), dayKey));
  return pickDaily(await loadBank(), space.id, dayIndex).map((item) => toStep(item, `${space.id}:${dayKey}`));
}

/** Opens the shared session, or joins the one my partner's phone opened first. Needs the server. */
export async function openDailySession(space: { id: string; createdAt: number }, dayKey: string): Promise<string> {
  const id = dailyId(dayKey);
  await createSession<DailyConfig, StepItem>({
    id, moduleId: MODULE_ID, mode: 'daily', pace: 'async', reveal: 'per-session', autoNotify: false,
    config: { v: 1, day: dayKey, bank: BANK_REV }, steps: await dailySteps(space, dayKey),
  });
  return id;
}
