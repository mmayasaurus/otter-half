// The same home pieces as a list with priorities, for a home that arranges cards itself, and as one slot.
import { useMemo, type ReactElement } from 'react';
import type { HomeCard } from '../types';
import { CratesCard, KeyBannerCard } from './CratesCard';
import { InviteChip } from './InviteChip';
import { PlanksCard } from './PlanksCard';
import { useHomeState } from './state';

export function useOnboardingHomeCards(): HomeCard[] {
  const state = useHomeState();
  const crates = state !== null && state.crates !== 'hidden';
  const banner = state?.banner === true && !crates;
  const planks = state !== null && state.planks !== 'hidden';
  return useMemo(() => [
    ...(crates ? [{ id: 'meta-onboarding.crates', priority: 80, render: () => <CratesCard /> }] : []),
    ...(banner ? [{ id: 'meta-onboarding.key-banner', priority: 60, render: () => <KeyBannerCard /> }] : []),
    ...(planks ? [{ id: 'meta-onboarding.planks', priority: 40, render: () => <PlanksCard /> }] : []),
  ], [crates, banner, planks]);
}

export function OnboardingHomeSlot(): ReactElement | null {
  const cards = useOnboardingHomeCards();
  return (
    <div className="flex flex-col gap-4 empty:hidden">
      <InviteChip />
      {cards.map((c) => <div key={c.id}>{c.render()}</div>)}
    </div>
  );
}
