// What home shows of this kit right now; the three home pieces and useOnboardingHomeCards read the same answer.
import { useCrew, useJourneyDoc, useMine } from '../hooks';
import { useJourneyInternal } from '../journey';
import { cratesView, keyBannerDue, type CratesView } from '../logic/journey';
import { planksView, type PlanksView } from '../logic/planks';
import { platformFamily } from '../platform';
import { useEnv } from '../ports';

export interface HomeState {
  journey: ReturnType<typeof useJourneyInternal>;
  crates: CratesView;
  banner: boolean;
  planks: PlanksView;
}
/** null while anything is still being read, so nothing flashes. */
export function useHomeState(): HomeState | null {
  const env = useEnv();
  const crew = useCrew();
  const today = env.days.useToday();
  const journey = useJourneyInternal();
  const { journey: doc } = useJourneyDoc();
  const { mine, loading } = useMine();
  const key = env.hooks.useRaftKey();
  if (!crew || loading || journey.loading) return null;
  return {
    journey,
    crates: cratesView({
      crates: journey.crates, me: crew.me.id, journeyDay: journey.journeyDay, today,
      lastSpotlightDay: mine.lastSpotlightDay, allOpenDay: mine.allOpenDay,
    }),
    banner: keyBannerDue({
      available: key.available, saved: key.mine, dismissed: mine.hidden?.keyBanner === true, journeyDay: journey.journeyDay,
      iosTab: platformFamily(env.device.platform()) === 'ios' && !env.device.standalone(),
    }),
    planks: planksView({
      built: journey.raftBuilt, builtDay: doc?.raftBuiltAt ? env.days.dayOf(doc.raftBuiltAt) : undefined,
      today, journeyDay: journey.journeyDay, tucked: mine.hidden?.planks === true,
    }),
  };
}
