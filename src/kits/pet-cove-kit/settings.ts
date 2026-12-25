// Cove settings: some shared, some mine, and two that need both of us (spec section 9).
import { useCallback, useMemo } from 'react';
import { db, useSession } from '@/core/sdk';
import { settings as platformSettings } from '@/core/services';
import { useFeatures } from '@/core/registry';
import { COLL, COVE } from './constants';
import { COVE_PLACES } from './content/places';
import { CoveError } from './errors';
import { useEngine, useLists } from './hooks';
import { SHARE_CATEGORIES } from './logic/share';
import { colorsShown } from './pool';
import { eveningHourOf } from './raft';
import { crew, crewOrNull, ensureCove, mineOf, patchMine, settingsDoc } from './store';
import type { CoveSettings, MemberId, RaftSettings } from './types';

/** The setting `pet-goods-kit` reads before a Pearl purchase; kept equal to our effective value. */
const PEARL_MODE_KEY = 'pet.pearlSpending';

/** 'ask-first' as soon as either of us says so; going back to 'open' takes both. */
export function pearlModeOf(doc: RaftSettings, ids: readonly MemberId[]): 'open' | 'ask-first' {
  return ids.some((id) => doc.pearlVotes?.[id] === 'ask-first') ? 'ask-first' : 'open';
}

function read(): CoveSettings {
  const c = crewOrNull();
  const shared = settingsDoc();
  const mine = c ? mineOf(c.me.id) : {};
  return {
    hemisphere: shared.hemisphere === 'south' ? 'south' : 'north',
    seasonsOn: shared.seasonsOn !== false,
    pearlSpending: pearlModeOf(shared, c?.ids ?? []),
    feedOptIn: mine.feedOptIn ?? {},
    showOurColors: colorsShown(),
    quietCalls: mine.quietCalls === true,
    myPearlVote: c && shared.pearlVotes?.[c.me.id] === 'ask-first' ? 'ask-first' : 'open',
    myShowColors: c !== null && shared.showColors?.[c.me.id] === true,
    eveningHour: c ? eveningHourOf(c.me.id) : COVE.eveningHourDefault,
    tapToHold: mine.tapToHold === true,
  };
}

async function save(patch: Partial<CoveSettings>): Promise<void> {
  await ensureCove();
  const { me, ids } = crew();
  const shared: Record<string, unknown> = {};
  const mine: Record<string, unknown> = {};
  if (patch.hemisphere !== undefined) shared.hemisphere = patch.hemisphere === 'south' ? 'south' : 'north';
  if (patch.seasonsOn !== undefined) shared.seasonsOn = Boolean(patch.seasonsOn);
  // Writing one of the two mutual values means casting my own vote; the effective value follows from both.
  const vote = patch.myPearlVote ?? patch.pearlSpending;
  if (vote !== undefined) shared.pearlVotes = { [me.id]: vote === 'ask-first' ? 'ask-first' : 'open' };
  const colors = patch.myShowColors ?? patch.showOurColors;
  if (colors !== undefined) shared.showColors = { [me.id]: Boolean(colors) };
  if (patch.feedOptIn !== undefined) {
    mine.feedOptIn = Object.fromEntries(SHARE_CATEGORIES.filter((c) => patch.feedOptIn?.[c] !== undefined).map((c) => [c, patch.feedOptIn?.[c] === true]));
  }
  if (patch.quietCalls !== undefined) mine.quietCalls = Boolean(patch.quietCalls);
  if (patch.tapToHold !== undefined) mine.tapToHold = Boolean(patch.tapToHold);
  if (patch.eveningHour !== undefined) {
    if (!Number.isInteger(patch.eveningHour) || patch.eveningHour < 12 || patch.eveningHour > 23) throw new CoveError('invalid', 'The evening starts between 12 and 23');
    mine.eveningHour = patch.eveningHour;
  }
  if (Object.keys(shared).length) await db.merge(COLL.raft, 'settings', shared);
  if (Object.keys(mine).length) await patchMine(mine);
  if (vote !== undefined) await platformSettings.setSpace(PEARL_MODE_KEY, pearlModeOf(settingsDoc(), ids));
}

export function useCoveSettings(): [CoveSettings, (patch: Partial<CoveSettings>) => Promise<void>] {
  useEngine();
  const lists = useLists([COLL.raft, COLL.mine]);
  const session = useSession();
  const value = useMemo(read, [lists, session]);
  return [value, useCallback((patch: Partial<CoveSettings>) => save(patch), [])];
}

/** The Cove's places whose module is installed. All of them until the registry has loaded. */
export function useCovePlaces(): typeof COVE_PLACES {
  const { features, loading } = useFeatures();
  return useMemo(() => {
    if (loading) return COVE_PLACES;
    const installed = new Set(features.map((f) => f.id));
    return COVE_PLACES.filter((p) => installed.has(p.module));
  }, [features, loading]);
}
