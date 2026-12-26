// Two titles, one spine (spec 3.6). The pop happens once; after that the pair just stands there.
import { useState } from 'react';
import { haptics } from '@/core/fx';
import { useMe } from '@/core/sdk';
import { ChoiceRow, RevealStage, SessionShell } from '@/kits/party-stage-kit';
import { YarnMenu } from '../components/YarnMenu';
import { TITLE } from '../config';
import { pickTitle } from '../data';
import { usePartnerWho } from '../hooks/people';
import type { Flow } from '../hooks/useYarnFlow';
import { areTwins, stitch } from '../logic/title';
import type { Pick3 } from '../logic/types';
import { BindNow } from './PagesView';
import type { StageProps } from './WriteView';

/** Titles that have popped on this phone since the app was opened. */
const popped = new Set<string>();
export const hasPopped = (flow: Flow): boolean => popped.has(flow.yarn.id) || flow.titles.step.watched;

const Spine = ({ text }: { text: string | null }) => (
  <p className="font-display text-xl font-semibold leading-snug [overflow-wrap:anywhere]">{text ?? 'You name it'}</p>);

export function TitlePop({ flow, instant, onDone }: { flow: Flow; instant: boolean; onDone: () => void }) {
  const me = useMe();
  const partner = usePartnerWho();
  const { pa, pb } = flow.titles.info;
  const [mine, theirs] = flow.yarn.config.starter === me.id ? [pa, pb] : [pb, pa];
  return (
    <RevealStage left={<Spine text={mine} />} right={<Spine text={theirs} />} me={me} partner={partner} instant={instant}
      verdict={areTwins(pa, pb) ? 'twin' : 'none'} caption={areTwins(pa, pb) ? 'The same title, twice. That settles it.' : 'Two titles. One spine.'}
      answers={{ me: mine, partner: theirs }}
      onDone={() => {
        popped.add(flow.yarn.id);
        flow.titles.step.markWatched().catch((err: unknown) => console.warn('[party-yarn] still to be marked as seen', err));
        onDone();
      }} />
  );
}

export function VoteView({ flow, live, onExit }: StageProps) {
  const me = useMe();
  const partner = usePartnerWho();
  const [instant] = useState(() => hasPopped(flow));
  const [open, setOpen] = useState(instant);
  const { yarn, titles: { info }, meta, partnerId } = flow;
  const pa = info.pa ?? '';
  const pb = info.pb ?? '';
  const mine = meta?.picks?.[me.id];
  const theirs = meta?.picks?.[partnerId];
  const sub = (id: Pick3, otherwise?: string): { sub?: string } => {
    const text = theirs === id ? `${partner.name} picked this one` : otherwise;
    return text ? { sub: text } : {};
  };
  const pick = (id: Pick3): void => {
    haptics.light();
    if (theirs) flow.binding.mineToBind();
    void pickTitle(yarn.id, me.id, id);
  };
  return (
    <SessionShell title={TITLE} me={me} partner={partner} partnerState={live.partnerState} onExit={onExit} menu={<YarnMenu flow={flow} />}>
      <div className="flex flex-col gap-6">
        <TitlePop flow={flow} instant={instant} onDone={() => setOpen(true)} />
        {open ? (
          <div className="flex flex-col gap-3">
            <h2 className="text-center font-display text-xl font-semibold">Which one goes on the cover?</h2>
            <ChoiceRow<Pick3> layout="stack" label="Which one goes on the cover?" {...(mine ? { value: mine } : {})} onPick={pick} options={[
              { id: 'a', label: pa, ...sub('a') },
              { id: 'b', label: pb, ...sub('b') },
              { id: 'stitch', label: stitch(pa, pb), ...sub('stitch', 'Stitch them') },
            ]} />
            <p role="status" className="text-balance text-center text-sm font-semibold text-ink-2">
              {mine ? 'Picked. You can still change it until the book is bound.' : 'Two different picks get stitched together.'}
            </p>
            <BindNow flow={flow} />
          </div>
        ) : null}
      </div>
    </SessionShell>
  );
}
