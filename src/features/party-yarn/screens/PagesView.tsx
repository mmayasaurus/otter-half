// My title floats and the loose pages are open (spec 3.6).
import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { useConnection, useMe } from '@/core/sdk';
import { Button, toast } from '@/core/ui';
import { SealedBubble, SessionShell, WaitingPanel } from '@/kits/party-stage-kit';
import { LoosePages } from '../components/LoosePages';
import { YarnMenu } from '../components/YarnMenu';
import { YarnRope } from '../components/YarnRope';
import { TITLE } from '../config';
import { usePartnerWho } from '../hooks/people';
import { useAway } from '../hooks/useAway';
import type { Flow } from '../hooks/useYarnFlow';
import { authored } from '../logic/book';
import type { StageProps } from './WriteView';

export const BINDING_OFFLINE = 'Binding needs a connection. The pages are safe.';

/** After three days one of us may close the cover alone (spec 4.8). */
export function BindNow({ flow }: { flow: Flow }) {
  const { online } = useConnection();
  if (flow.bind !== 'solo') return null;
  return (
    <div className="flex flex-col gap-1">
      <Button block variant="secondary" loading={flow.binding.busy} onClick={() => { if (online) void flow.binding.bind(); else toast(BINDING_OFFLINE); }}>Bind it now</Button>
      {flow.binding.failed ? <p role="status" className="text-center text-sm font-semibold text-ink-2">{BINDING_OFFLINE}</p> : null}
    </div>
  );
}

export function PagesView({ flow, live, onExit }: StageProps) {
  const me = useMe();
  const partner = usePartnerWho();
  const away = useAway(flow.yarn.id);
  const [reading, setReading] = useState(false);
  const { step } = flow.titles;
  const bare = authored(flow.pages).length === 0;
  const unseal = (): void => {
    step.unseal().catch((err: unknown) => {
      console.warn('[party-yarn] the title stays sealed', err);
      toast('That title is staying put.');
    });
  };
  return (
    <SessionShell title={TITLE} me={me} partner={partner} partnerState={live.partnerState} onExit={onExit} menu={<YarnMenu flow={flow} />}>
      <div className="flex flex-col gap-6">
        <YarnRope yarn={flow.yarn} />
        <div className="flex flex-col items-center gap-3 text-center">
          <SealedBubble state="mine" who={partner} size="lg" />
          <p className="font-display text-xl font-semibold">Your title is sealed and floating.</p>
        </div>
        {bare ? <p className="text-balance text-center text-ink-2">There are no lines left in this story. It can still drift off, from the menu above.</p> : (
          <div className="flex flex-col gap-2">
            <Button block size="lg" icon={BookOpen} onClick={() => setReading(true)}>Read the pages</Button>
            <BindNow flow={flow} />
            {step.canUnseal ? <Button block variant="ghost" onClick={unseal}>Change my title</Button> : null}
          </div>
        )}
        <WaitingPanel headline="Meanwhile" actions={away} />
      </div>
      {reading ? <LoosePages yarn={flow.yarn} pages={flow.pages} onClose={() => setReading(false)} /> : null}
    </SessionShell>
  );
}
