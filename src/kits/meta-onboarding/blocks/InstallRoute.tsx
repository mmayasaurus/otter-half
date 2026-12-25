import '../live/install';
import type { ReactElement } from 'react';
import { OnboardingGate } from '../OnboardingGate';
import { InstallCoach } from '../screens/InstallCoach';

export default function InstallRoute(): ReactElement {
  return <OnboardingGate><InstallCoach /></OnboardingGate>;
}
