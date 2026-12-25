// A pocket-size app around the kit: the router the shell normally provides, on whichever Env is in context.
import type { ReactElement } from 'react';
import { Button } from '@/core/ui';
import { OnboardingGate } from '../OnboardingGate';
import { OnboardingHost } from '../OnboardingHost';
import { OnboardingHomeSlot } from '../home/homeCards';
import { useEnv } from '../ports';
import { InstallCoach } from '../screens/InstallCoach';
import { JoinScreen } from '../screens/JoinScreen';
import { WelcomeFlow } from '../screens/WelcomeFlow';

function Home(): ReactElement {
  const raft = useEnv().identity.useRaft();
  return (
    <div className="h-full overflow-y-auto bg-bg px-4 pb-28 pt-safe-4">
      <div className="mx-auto max-w-[28rem]">
        <h1 className="mb-1 text-[1.7rem] text-ink">Home</h1>
        <p className="mb-4 text-ink-2">{raft?.name}. The app's own home goes here; below are this kit's pieces.</p>
        <OnboardingHomeSlot />
      </div>
    </div>
  );
}
export function App(): ReactElement {
  const { nav, identity } = useEnv();
  const { path } = nav.useLocation();
  const raft = identity.useRaft();
  return (
    <>
      <OnboardingGate>
        {path.startsWith('/install') ? <InstallCoach /> : path.startsWith('/join') ? <JoinScreen /> : path.startsWith('/welcome') ? <WelcomeFlow />
          : path === '/' ? <Home /> : (
            <div className="grid h-full place-content-center gap-4 bg-bg p-6 text-center"><p className="text-ink">This leads to {path}</p><Button onClick={nav.back}>Back</Button></div>
          )}
      </OnboardingGate>
      {raft && <OnboardingHost />}
    </>
  );
}
