// Test scaffolding, not a feature: a sealed pair over one ephemeral channel, to prove the ritual on two phones.
// Nothing is stored and nothing survives a reload. Durable sealed answers are party-play-kit's job.
import { useEffect, useRef, useState } from 'react';
import type { JSX } from 'react';
import { Button } from '@/core/ui';
import { now, useChannel, useConnection, useMe, usePresence } from '@/core/sdk';
import { bubbleState, derivePartnerState, popDelay } from '../logic';
import { ChoiceRow } from '../ChoiceRow';
import { PromptCard } from '../PromptCard';
import { RevealStage } from '../RevealStage';
import { SealButton } from '../SealButton';
import { SealedBubble } from '../SealedBubble';
import { SessionShell } from '../SessionShell';
import { StampTray } from '../StampTray';
import { WaitingPanel } from '../WaitingPanel';
import type { StampId, Who } from '../types';

type Sealed = { answer: string; at: number };
type GalleryMsg =
  | { t: 'typing'; on: boolean }
  | { t: 'sealed'; answer: string; at: number }
  | { t: 'hello' }
  | { t: 'reset' };

const OPTIONS = [{ id: 'fog', label: 'Fog picnic' }, { id: 'dark', label: 'Dark museum' }];
const labelOf = (id: string) => OPTIONS.find((o) => o.id === id)?.label ?? id;

declare global {
  interface Window { __stagePops?: { target: number; learned: number; popped: number }[] }
}

export function TwoPhoneDemo(p: { partner: Who }): JSX.Element {
  const me = useMe();
  const { online } = useConnection();
  const presence = usePresence();
  const [pick, setPick] = useState<string | undefined>();
  const [mine, setMine] = useState<Sealed | null>(null);
  const [theirs, setTheirs] = useState<Sealed | null>(null);
  const [typing, setTyping] = useState(false);
  const [stamp, setStamp] = useState<StampId | undefined>();
  const [note, setNote] = useState('');
  const mineRef = useRef(mine);
  mineRef.current = mine;
  const box = useRef<HTMLDivElement | null>(null);

  const clear = () => {
    setPick(undefined); setMine(null); setTheirs(null); setTyping(false); setStamp(undefined); setNote('');
  };
  const send = useChannel<GalleryMsg>('party-stage-kit.gallery', (msg) => {
    if (msg.t === 'typing') setTyping(msg.on);
    else if (msg.t === 'sealed') setTheirs({ answer: msg.answer, at: msg.at });
    else if (msg.t === 'reset') clear();
    else if (mineRef.current) send({ t: 'sealed', ...mineRef.current });
  });

  useEffect(() => {
    if (online) send({ t: 'hello' });
  }, [online, send]);

  const revealed = mine !== null && theirs !== null;
  const revealAt = revealed ? Math.max(mine.at, theirs.at) : 0;

  // Log the pop in server time so the scenario can compare the two phones.
  useEffect(() => {
    const node = box.current;
    if (!revealed || !node) return undefined;
    const learned = now();
    const watch = new MutationObserver(() => {
      if (!node.querySelector('[data-reveal-content]')) return;
      (window.__stagePops ??= []).push({ target: revealAt + 1500, learned, popped: now() });
      watch.disconnect();
    });
    watch.observe(node, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, [revealed, revealAt]);

  const seal = () => {
    if (!pick) return;
    const entry = { answer: pick, at: now() };
    setMine(entry);
    send({ t: 'sealed', ...entry });
  };

  return (
    <div ref={box} data-testid="two-phone-demo" className="h-[44rem] overflow-hidden rounded-card border-2 border-line">
      <SessionShell title="Two phones" step={revealed ? 1 : 0} steps={2} me={me} partner={p.partner} onExit={() => setNote('Exit pressed.')}
        partnerState={revealed ? undefined : derivePartnerState({ online: presence.online, inThisGame: presence.online, typing, sealed: theirs !== null })}
        footer={revealed
          ? <Button variant="secondary" block onClick={() => { clear(); send({ t: 'reset' }); }}>Reset both phones</Button>
          : <SealButton ready={pick !== undefined} sealed={mine !== null} onSeal={seal} />}>
        {revealed ? (
          <>
            <RevealStage key={revealAt} me={me} partner={p.partner}
              left={<p className="text-[1.0625rem] font-bold">{labelOf(mine.answer)}</p>}
              right={<p className="text-[1.0625rem] font-bold">{labelOf(theirs.answer)}</p>}
              answers={{ me: labelOf(mine.answer), partner: labelOf(theirs.answer) }}
              verdict={mine.answer === theirs.answer ? 'twin' : 'discovery'} delayMs={popDelay(revealAt, now())} />
            <StampTray given={stamp} onStamp={setStamp} />
          </>
        ) : (
          <>
            <PromptCard size="md" eyebrow="Would you rather" depth={1} text="A picnic in fog or a museum with the lights off?" />
            <ChoiceRow options={OPTIONS} value={pick} disabled={mine !== null}
              onPick={(id) => { setPick(id); send({ t: 'typing', on: true }); }} />
            <div className="flex justify-center"><SealedBubble state={bubbleState(mine !== null, theirs !== null)} who={p.partner} /></div>
            {mine ? (
              <WaitingPanel headline="Sealed. It pops when you're both in." actions={[
                { label: 'Bank another round', hint: 'Up to three ahead', onPress: () => setNote('Banked.') },
                { label: 'Write a bottle', onPress: () => setNote('Bottle opened.') },
              ]} />
            ) : null}
          </>
        )}
        {note ? <p role="status" className="text-center text-[0.875rem] text-ink-2">{note}</p> : null}
      </SessionShell>
    </div>
  );
}
