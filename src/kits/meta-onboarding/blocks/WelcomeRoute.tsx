import '../live/install';
import type { ReactElement } from 'react';
import { OnboardingGate } from '../OnboardingGate';
import { WelcomeFlow } from '../screens/WelcomeFlow';

export default function WelcomeRoute(): ReactElement {
  return <OnboardingGate><WelcomeFlow /></OnboardingGate>;
}
