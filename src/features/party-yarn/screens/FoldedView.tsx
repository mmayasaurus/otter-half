// Not my turn (spec 3.4). Things to do, and never a word about who is taking their time.
import { useState } from 'react';
import { useMe } from '@/core/sdk';
import { SessionShell, WaitingPanel } from '@/kits/party-stage-kit';
import { FoldedPaper } from '../components/FoldAnimation';
import { YarnMenu } from '../components/YarnMenu';
import { YarnRope } from '../components/YarnRope';
import { TITLE } from '../config';
import { FOLDED_LINES, FOLDED_LINES_OPEN } from '../content/lines';
import { usePartnerWho } from '../hooks/people';
import { useAway } from '../hooks/useAway';
import { hash32 } from '@/kits/party-deck-kit';
import type { StageProps } from './WriteView';

export function FoldedView({ flow, live, onExit, sent }: StageProps & { sent: string | null }) {
  const me = useMe();
  const partner = usePartnerWho();
  const { yarn } = flow;
  const actions = useAway(yarn.id);
  const [shown] = useState(sent);
  const bank = yarn.config.vis === 'all' ? FOLDED_LINES_OPEN : yarn.config.vis === 'words' ? FOLDED_LINES.slice(1) : FOLDED_LINES;
  const knots = `${yarn.state.n} of ${yarn.state.length} knots`;
  return (
    <SessionShell title={TITLE} step={yarn.state.n} steps={yarn.state.length} me={me} partner={partner} partnerState={live.partnerState} onExit={onExit} menu={<YarnMenu flow={flow} />}>
      <div className="flex flex-col gap-6">
        <YarnRope yarn={flow.yarn} />
        <FoldedPaper {...(shown ? { text: shown } : {})} caption={shown ? bank[hash32(`${yarn.id}.${yarn.state.n}`) % bank.length]! : knots} />
        <WaitingPanel headline={live.partnerState === 'away' ? 'Folded over. It comes back with the tide.' : 'Folded over. The pen is moving.'} actions={actions} />
      </div>
    </SessionShell>
  );
}
