// /draw: one route whose view follows my private draft: choose, pad, clue or packed (spec 3.2).
import { useCallback, useState } from 'react';
import { haptics, prefersReducedMotion, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useConnection, useMe, usePartner } from '@/core/sdk';
import { Button, EmptyState, Menu, PartnerGate, Screen, confirmDialog, toast } from '@/core/ui';
import { DrawingThumb, useStoredDrawingState } from '@/kits/party-canvas-kit';
import type { Drawing } from '@/kits/party-canvas-kit';
import { useDeck } from '@/kits/party-deck-kit';
import { WaitingPanel } from '@/kits/party-stage-kit';
import { MAX_FLOATING, TITLE } from '../config';
import { wordDeck } from '../deck';
import { SENT_LINE } from '../hooks/useBackground';
import { skipWords, useOffer } from '../hooks/useOffer';
import { RESTING_LINE, useResting } from '../hooks/useResting';
import { deleteDraft, patchDraft, pickedWord } from '../store/draft';
import type { DraftDoc } from '../logic/types';
import { useRounds } from '../store/rounds';
import { FULL_LINE, floatingCount, sendDraft } from '../store/send';
import type { Frame } from '../ui/Page';
import { SEND_OFF_MS, SendOff } from '../ui/SendOff';
import { ChooseWords } from './ChooseWords';
import { ClueView } from './ClueView';
import { PadView } from './PadView';

const frame: Frame = ({ children, footer, menu }) => (
  <Screen title="Your easel" footer={footer} actions={menu}>{children}</Screen>
);

const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

export function Easel() {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const deck = useDeck(wordDeck);
  const { rounds } = useRounds();
  const { resting } = useResting(rounds.filter((r) => r.status === 'active').map((r) => r.config.cardId));
  const [stage, setStage] = useState<'idle' | 'sending' | 'away'>('idle');
  const offer = useOffer('easel', { enabled: stage === 'idle' });
  const { draft } = offer;
  const word = pickedWord(draft);
  const full = floatingCount(rounds, resting) >= MAX_FLOATING;

  const send = useCallback(async (drawing?: Drawing) => {
    setStage('sending');
    const r = await sendDraft(me.id, resting, drawing);
    if (r.status === 'sent') {
      sfx.play('whoosh');
      haptics.light();
      setStage('away');
      await wait(prefersReducedMotion() ? 200 : SEND_OFF_MS);
      toast(SENT_LINE, { icon: '⛵', key: 'doodle-sent' });
      nav.go(`/m/${r.id}`, { replace: true });
      return;
    }
    if (r.status === 'full') toast(FULL_LINE, { icon: '🌊' });
    if (r.status === 'error') toast('That did not go out. Give it another go.', { tone: 'warn' });
    setStage('idle');
  }, [me.id, nav, resting]);

  const discard = async (d: DraftDoc): Promise<void> => {
    if (!(await confirmDialog({ title: 'Put this one down?', body: 'The page and its word go back to the sea.', confirmLabel: 'Put it down', danger: true }))) return;
    nav.go('/', { replace: true });
    await deleteDraft(me.id, 'easel', d.rid);
    await skipWords(deck, d.offer);
  };
  const back = (): Promise<void> => patchDraft(me.id, 'easel', { pick: null, own: null, rid: null, locked: null, clue: null });
  const menu = draft && word ? (
    <Menu label="More" items={[
      !draft.locked && !draft.ready && { label: 'Back to words', onSelect: () => void back() },
      { label: 'Put this one down', danger: true, onSelect: () => void discard(draft) },
    ]} />
  ) : undefined;

  if (stage !== 'idle') return frame({ children: <SendOff away={stage === 'away'} /> });

  if (draft && word && draft.rid) {
    if (offer.pickRests && !draft.ready) {
      return frame({
        children: <EmptyState icon="🌊" title={RESTING_LINE} body="The next three are on the house."
          action={<Button onClick={() => void offer.redeal({ free: true })}>Three new words</Button>} />,
      });
    }
    if (draft.ready) return <Packed draft={draft} menu={menu} onTry={() => void send()} />;
    if (draft.mode === 'clue') {
      return partner ? (
        <ClueView key={draft.rid} word={word} initial={draft.clue ?? []} frame={frame} menu={menu} locked={Boolean(draft.locked)} sendLabel="Send clue"
          onBack={() => void back()}
          onType={() => void offer.lock()}
          onSend={async (clue) => {
            await patchDraft(me.id, 'easel', { clue });
            await send();
          }} />
      ) : frame({ menu, children: <PartnerGate title="Clues need a reader" body="Your word stays right here until a second otter joins." /> });
    }
    return (
      <PadView key={draft.rid} word={word} rid={draft.rid} frame={frame} menu={menu} locked={Boolean(draft.locked)}
        onLock={() => void offer.lock()} onBack={() => void back()} onSend={send} />
    );
  }
  if (full && !draft) {
    return frame({
      children: <WaitingPanel headline="Five doodles are floating. That's a full tide." actions={[
        { label: 'Write a bottle', onPress: () => nav.go('/bottles') }, { label: 'Open the gallery', onPress: () => nav.go('/gallery') },
      ]} />,
    });
  }
  return <ChooseWords offer={offer} frame={frame} onStart={async (pick, own, mode) => { await offer.confirm(pick, own, mode); }} />;
}

function Packed({ draft, menu, onTry }: { draft: DraftDoc; menu: React.ReactNode; onTry(): void }) {
  const nav = useNav();
  const { online } = useConnection();
  const { drawing } = useStoredDrawingState(draft.ink?.coll ?? '', draft.ink?.id);
  return frame({
    menu,
    footer: (
      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={() => nav.open('party-sandbar')}>Back to the Sandbar</Button>
        <Button className="flex-1" onClick={onTry}>Try now</Button>
      </div>
    ),
    children: (
      <div className="flex flex-col items-center gap-5 pt-6 text-center" data-testid="packed">
        {drawing && <DrawingThumb drawing={drawing} size={220} alt="Your packed doodle" />}
        {draft.mode === 'clue' && <p className="font-display text-2xl text-ink">{draft.clue?.join(' · ')}</p>}
        <p className="max-w-xs font-display text-xl text-ink">
          {online ? 'Packed and waiting. Try it again when there is room.' : "Packed and ready. It sends itself when you're back online."}
        </p>
        <p className="text-sm font-semibold text-ink-2">{TITLE} keeps it safe on your easel.</p>
      </div>
    ),
  });
}
