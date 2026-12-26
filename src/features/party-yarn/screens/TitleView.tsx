// Told, and my title is not sealed yet (spec 3.5). No pages here: the title is given blind.
import { useState } from 'react';
import { haptics } from '@/core/fx';
import { useConnection, useMe } from '@/core/sdk';
import { Button, TextField, toast } from '@/core/ui';
import { HostLine, SealButton, SessionShell, WaitingPanel, partySfx } from '@/kits/party-stage-kit';
import { Facts, VIS_LABEL, plural } from '../components/Bits';
import { YarnMenu } from '../components/YarnMenu';
import { YarnRope } from '../components/YarnRope';
import { TITLE, TITLE_MAX, TITLE_MIN } from '../config';
import { genreTitle } from '../deck';
import { usePartnerWho } from '../hooks/people';
import { useAway } from '../hooks/useAway';
import { cleanTitle, countChars, fits } from '../logic/text';
import type { StageProps } from './WriteView';

export function TitleView({ flow, live, onExit }: StageProps) {
  const me = useMe();
  const partner = usePartnerWho();
  const { online } = useConnection();
  const { yarn, titles, binding, full } = flow;
  const away = useAway(yarn.id);
  const [raw, setRaw] = useState('');
  const [busy, setBusy] = useState(false);
  const title = cleanTitle(raw);
  const long = countChars(title) > TITLE_MAX;
  const can = titles.open && online;

  const seal = async (answer: { text: string } | null): Promise<void> => {
    setBusy(true);
    if (titles.step.partnerSealed) binding.mineToBind();
    try {
      await titles.step.seal(answer);
      if (answer === null) partySfx.seal(); // the seal button has a sound of its own
      haptics.success();
    } catch (err) {
      console.warn('[party-yarn] the title was not sealed', err);
      toast("That didn't go through. Try again.", { tone: 'warn' });
      setBusy(false);
    }
  };

  return (
    <SessionShell title={TITLE} me={me} partner={partner} partnerState={live.partnerState} onExit={onExit} menu={<YarnMenu flow={flow} />}
      footer={full ? undefined : (
        <div className="flex flex-col gap-1">
          <SealButton ready={can && !busy && fits(title, TITLE_MIN, TITLE_MAX)} sealed={false} onSeal={() => void seal({ text: title })}
            labels={{ seal: 'Seal the title', notReady: 'Two letters will do.' }} />
          <Button block variant="ghost" disabled={!can || busy} onClick={() => void seal(null)}>You name it</Button>
        </div>
      )}>
      <div className="flex flex-col gap-6">
        <YarnRope yarn={flow.yarn} />
        <div className="flex flex-col gap-2 text-center">
          <h2 className="font-display text-[2rem] font-semibold leading-tight">It&apos;s told.</h2>
          <p className="text-balance text-ink-2">Name it before you read it. Your partner is doing the same.</p>
        </div>
        {full ? (
          <>
            <HostLine text="Three titles are already floating. This one can wait its turn." />
            <WaitingPanel headline="Meanwhile" actions={away} />
          </>
        ) : (
          <>
            <TextField label="Your title" value={raw} onChange={setRaw} disabled={!can || busy} placeholder="The Night the Kettle Lied" autoComplete="off"
              hint={can ? `${countChars(title)} / ${TITLE_MAX}` : online ? 'One moment.' : "Titles open when you're back online."}
              {...(long ? { error: `Up to ${TITLE_MAX} characters fit on the spine.` } : {})} />
            <Facts>{plural(yarn.state.length, 'line')}{VIS_LABEL[yarn.config.vis]}{genreTitle(yarn.config.opener?.genre ?? 'blank')}</Facts>
          </>
        )}
      </div>
    </SessionShell>
  );
}
