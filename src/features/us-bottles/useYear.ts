// The Year Capsule as the hub, the bay and the home card see it.
import { useEffect, useMemo } from 'react';
import { now } from '@/core/sdk';
import { useSpaceSetting } from '@/core/services';
import { useSealedPairs } from '@/kits/us-seal-kit';
import { capsuleReady, customView, halfState, yearView, type YearView } from './capsule';
import { halvesTogether, settleOpened } from './capsuleStore';
import { quietly } from './store';
import { CAPSULE_DAY, PARTS, type CapsuleHalf, type CapsuleRow } from './model';
import { onDay } from './Paper';
import { useCapsules, useTick, type Us } from './useNotes';

export interface Year { view: YearView; md: string | null; setMd(md: string | null): void; capsules: CapsuleRow[]; custom: CapsuleRow[]; loading: boolean; ready: boolean }
export function useYear(us: Us): Year {
  const { capsules, loading } = useCapsules();
  const [md, setMd] = useSpaceSetting<string | null>(CAPSULE_DAY, null);
  const pairs = useSealedPairs<CapsuleHalf>(PARTS);
  const tick = useTick();
  return useMemo(() => {
    const t = tick >= 0 ? now() : 0;
    const mine = new Map(pairs.map((p) => [p.pairId, p.state.mine]));
    return {
      view: yearView({ md, today: us.today, now: t, me: us.me.id, capsules, half: (id) => halfState(mine.get(id), t) }),
      md, setMd, capsules, loading,
      custom: capsules.filter((c) => c.kind === 'custom').sort((a, b) => a.openDay.localeCompare(b.openDay)),
      ready: capsuleReady(capsules, { me: us.me.id, now: t, today: us.today }),
    };
  }, [md, setMd, us, capsules, loading, pairs, tick]);
}

/** One quiet line for the row at the bottom of the bay. */
export function useCapsuleLine(us: Us): string {
  const { view, ready, custom } = useYear(us);
  if (ready) return 'A capsule is ready to open';
  const c = view.current;
  if (c.kind === 'write') return 'Write your half of this year’s';
  if (c.kind === 'soft') return 'Sealed. The wax is still soft.';
  if (c.kind === 'sealed' || c.kind === 'closing') return `The Year Capsule opens ${onDay(c.capsule.openDay)}`;
  if (c.kind === 'season') return "It's capsule season";
  const next = custom.find((x) => customView(x, us.today, us.me.id) === 'filling');
  if (next) return `${next.title} opens ${onDay(next.openDay)}`;
  return c.kind === 'off' ? `Capsule season opens ${onDay(c.opensOn)}` : 'Letters to the two of you, a year from now';
}

/** Shared milestones, noticed by whichever phone sees them first: both halves in, both lids lifted. */
export function useCapsuleMoments(us: Us, capsules: CapsuleRow[]): void {
  const pairs = useSealedPairs<CapsuleHalf>(PARTS);
  useEffect(() => {
    if (!us.partner) return;
    for (const c of capsules) {
      const pair = pairs.find((p) => p.pairId === c.id);
      if (pair?.state.mine && pair.state.theirs) halvesTogether(c);
      quietly(settleOpened(c));
    }
  }, [us, capsules, pairs]);
}
