import '../live/install';
import type { ReactElement } from 'react';
import { OnboardingGate } from '../OnboardingGate';
import { JoinScreen } from '../screens/JoinScreen';

export default function JoinRoute(): ReactElement {
  return <OnboardingGate><JoinScreen /></OnboardingGate>;
}
