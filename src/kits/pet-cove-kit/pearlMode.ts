// How Pearls may be spent. Each of us casts a vote; the effective mode is mirrored into a space setting, the only
// thing `pet-goods-kit` reads (spec 5.1, "Pearl mode contract").
import { db } from '@/core/sdk';
import { settings } from '@/core/services';
import { COLL } from './constants';
import { crewOrNull, noNetwork, report, settingsDoc } from './store';
import type { MemberId, RaftSettings } from './types';

type PearlMode = 'open' | 'ask-first';
const KEY = 'pet.pearlSpending';
/** Where the platform keeps space settings (docs/api/services.md). Loaded before the mirror is judged. */
const SPACE_SETTINGS = 'core.settings';

/** 'ask-first' as soon as either of us says so; a missing vote counts as 'open'. */
export function pearlModeOf(doc: RaftSettings, ids: readonly MemberId[]): PearlMode {
  return ids.some((id) => doc.pearlVotes?.[id] === 'ask-first') ? 'ask-first' : 'open';
}

/** Writes the effective mode where it differs. Two votes in the same second can leave the mirror behind. */
export async function mirrorPearlMode(): Promise<void> {
  if (noNetwork()) return;
  await Promise.all([db.load(COLL.raft), db.load(SPACE_SETTINGS)]);
  const c = crewOrNull();
  if (!c) return;
  const mode = pearlModeOf(settingsDoc(), c.ids);
  if (settings.getSpace<string>(KEY, 'open') !== mode) await settings.setSpace(KEY, mode);
}

/** Looks again shortly after a vote or the mirror changed on either phone. */
export function watchPearlMode(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const look = (): void => {
    clearTimeout(timer);
    timer = setTimeout(() => { mirrorPearlMode().catch((error: unknown) => report('the Pearl setting', error)); }, 500);
  };
  const offs = [COLL.raft, SPACE_SETTINGS].map((c) => db.subscribe(c, look));
  return () => { clearTimeout(timer); offs.forEach((off) => off()); };
}
