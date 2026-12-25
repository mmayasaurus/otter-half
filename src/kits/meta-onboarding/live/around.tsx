// Hooks and components of neighbouring kits, and the push slot's default.
import { useEffect, useMemo, useSyncExternalStore, type ReactElement } from 'react';
import { OfflineError, useConnection } from '@/core/sdk';
import { useFeatures } from '@/core/registry';
import { HoldButton, NotAvailableError, useRaftKey, useRaftKeyStatus } from '@/core/consent';
import { PawHoldPad, TideGoalCard, useAshore, usePawHold } from '@/core/days';
import { useStat } from '@/core/keepsakes';
import { RewardChips, useBond, useUnlock } from '@/core/rewards';
import type { HooksPort, PartsPort, PushView } from '../ports';
import { useSlots } from '../slots';

// ---- push: a registered slot wins, otherwise the push kit of this build (loaded when first needed) ----
type PushKit = typeof import('@/kits/meta-push');
let kit: PushKit | null | undefined;
let asked = false;
const waiting = new Set<() => void>();
function loadPush(): void {
  if (asked) return;
  asked = true;
  import('@/kits/meta-push').then((m) => { kit = m; }, () => { kit = null; }).finally(() => waiting.forEach((fn) => fn()));
}
const subscribePush = (fn: () => void): (() => void) => {
  waiting.add(fn);
  return () => void waiting.delete(fn);
};
let made: { of: PushKit; view: NonNullable<PushView> } | null = null;
function pushFrom(of: PushKit): NonNullable<PushView> {
  if (made?.of === of) return made.view;
  const { PushExplainerSheet, pushState } = of;
  const Explainer = ({ moment, onDone }: { moment: 'first-turn' | 'paired' | 'settings'; onDone(s: string): void }): ReactElement =>
    <PushExplainerSheet moment={moment} onDone={onDone} />;
  const view = { state: pushState, Explainer };
  made = { of, view };
  return view;
}
function usePush(): PushView {
  const { push } = useSlots();
  const loaded = useSyncExternalStore(subscribePush, () => kit, () => undefined);
  useEffect(() => { if (!push) loadPush(); }, [push]);
  if (push) return push;
  return loaded === undefined ? 'loading' : loaded === null ? null : pushFrom(loaded);
}

const RAFT_KEYS = false;

export const hooks: HooksPort = {
  usePaw: () => {
    const { mine, theirs, complete, metToday, holds } = usePawHold();
    return { mine, theirs, complete: complete || metToday, everMine: mine || holds > 0 };
  },
  useBondLevel: () => useBond().level,
  useAshore: () => useAshore().ashore,
  usePearlShelf: () => {
    const { open, rule, opensOn } = useUnlock('pet.shop.pearl');
    return { open, level: rule.level, opensOn };
  },
  useFeatureIds: () => {
    const { features } = useFeatures();
    return useMemo(() => new Set(features.filter((f) => f.status !== 'hidden').map((f) => f.id)), [features]);
  },
  // The Raft's server has no keys yet (meta-settings answers "not available"), so there is no plank, no banner and
  // no key day: nobody is offered something that cannot be saved. The day it has them, this one flag turns them on.
  useRaftKey: () => {
    const { has, wordsOnThisPhone, make } = useRaftKey();
    const { theirs } = useRaftKeyStatus();
    return {
      available: RAFT_KEYS, mine: has, theirs, words: wordsOnThisPhone,
      make: async () => {
        try {
          return await make();
        } catch (err) {
          if (err instanceof OfflineError || err instanceof NotAvailableError) return null;
          throw err;
        }
      },
    };
  },
  useOnline: () => useConnection().online,
  usePush,
  useTouchesSent: () => useStat('meta-home.touchSent', 'mine'),
};

export const parts: PartsPort = {
  PawPad: PawHoldPad,
  TideGoal: TideGoalCard,
  Chips: ({ receipt }) => (receipt ? <RewardChips receipt={receipt} anchor="inline" /> : null),
  Hold: HoldButton,
};
