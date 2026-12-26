// A finished Solo run: mine or my partner's. From mine, a rack can still go out as a challenge.
import { useEffect, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { celebrate, sfx } from '@/core/fx';
import { newId, now, useConnection, useMe, useMembers, usePartner, type Member } from '@/core/sdk';
import { Badge, Button, Card, Screen, Section, Sheet, toast } from '@/core/ui';
import { useDictionary, type Dictionary } from '@/kits/word-kit';
import { PuzzleShimmer, useSealedRound } from '@/kits/word-duo-kit';
import { CatchFlag } from '../components/art';
import { Vanished } from '../components/Gate';
import { BigWord } from '../components/WordViews';
import { ID, MAX_OPEN } from '../config';
import { many, STYLE_BLURB, STYLE_LABEL } from '../data/copy';
import { loadSendable, saveSendable, type Sendable } from '../hooks/local';
import { extra, revealNotice } from '../hooks/rounds';
import { reportSolo, sendRack } from '../hooks/solo';
import { useRounds, useSoloRuns } from '../hooks/useRounds';
import type { FlotsamEntry, RoundDoc, SoloRunDoc, Style } from '../logic/types';
import { openRounds } from '../logic/views';

export function SoloSummary({ runId }: { runId: string }) {
  const nav = useNav();
  const { rows, loading } = useSoloRuns();
  const doc = rows.find((r) => r.id === runId)?.data;
  return (
    <Screen title="Solo run" back={() => nav.go('/')}>
      {doc ? <Summary runId={runId} doc={doc} /> : loading ? <PuzzleShimmer /> : <Vanished />}
    </Screen>
  );
}

function Summary({ runId, doc }: { runId: string; doc: SoloRunDoc }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const members = useMembers();
  const { online } = useConnection();
  const { dict } = useDictionary();
  const { rows } = useRounds();
  const [sendable, setSendable] = useState<Sendable | null>(null);
  const [sending, setSending] = useState<number | null>(null);
  const mine = doc.by === me.id;
  const who = members.find((m) => m.id === doc.by);

  const cheer = useRef(mine && doc.best === true && doc.reported !== true);
  useEffect(() => {
    if (!cheer.current) return;
    cheer.current = false;
    celebrate('confetti');
    sfx.play('success');
  }, []);
  useEffect(() => {
    if (mine && online && !doc.reported) void extra('the solo report', () => reportSolo(runId, doc));
  }, [mine, online, runId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (mine) void loadSendable(runId).then(setSendable);
  }, [mine, runId]);

  const full = openRounds(rows, [me.id, ...(partner ? [partner.id] : [])]) >= MAX_OPEN;
  return (
    <div className="flex flex-col gap-6" data-testid="solo-summary">
      <Card className="text-center">
        {!mine && who && <p className="mb-1 text-ink-2">{who.name}'s run</p>}
        <h2 className="font-display text-4xl font-bold">{many(doc.cleared, 'rack')}</h2>
        <p className="text-lg text-ink-2"><span className="nums">{doc.score}</span> points · {many(doc.words, 'word')}</p>
        <p className="mt-2 flex flex-wrap justify-center gap-2">
          {doc.best && <Badge tone="accent">New best!</Badge>}
          {doc.calm && <Badge icon="🦦">Calm run</Badge>}
          {doc.swept && <Badge tone="good">{doc.swept.length === 1 ? 'One rack swept clean' : `${doc.swept.length} racks swept clean`}</Badge>}
        </p>
      </Card>
      {mine && <Button block size="lg" onClick={() => nav.go('/solo')}>Push off again</Button>}
      <Section title="Rack by rack" description={mine && partner && sendable && !doc.calm ? `Any rack can go to ${partner.name} as a ghost to race.` : undefined}>
        <ol className="flex flex-col gap-2">
          {doc.racks.map((r, i) => {
            const rack = sendable?.racks[i];
            const sent = sendable?.sent[String(i)] !== undefined;
            return (
              <li key={i} className="rounded-card border-2 border-line bg-surface p-3" data-testid="solo-row">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold"><span className="nums text-ink-2">{i + 1}</span> {r.name}</p>
                    <p className="flex items-center gap-1.5 text-sm"><CatchFlag filled={r.caught !== null} size={14} />{r.caught ? r.caught.toUpperCase() : <span className="text-ink-2">{r.got ? `${r.got.toUpperCase()} got away` : 'It got away'}</span>}</p>
                  </div>
                  <p className="shrink-0 text-right"><b className="nums">{r.points}</b><span className="block text-sm text-ink-2">{r.best && r.best !== r.caught ? r.best : ''}</span></p>
                </div>
                {mine && partner && rack && !doc.calm && (sent
                  ? <p className="mt-2 text-sm font-bold text-ink-2" role="status">Sent to {partner.name}</p>
                  : <Button className="mt-2" size="sm" variant="secondary" disabled={!online || full || !dict} onClick={() => setSending(i)}>Send to {partner.name}</Button>)}
              </li>
            );
          })}
        </ol>
        {doc.played > doc.racks.length && <p className="mt-2 text-sm text-ink-2">And {doc.played - doc.racks.length} more.</p>}
        {mine && partner && sendable && full && <p className="mt-2 text-sm text-ink-2">Five racks are already waiting on the tideline. Race one before sending more.</p>}
      </Section>
      {doc.longest && <Section title="Longest word">{doc.longest.length === 7 ? <BigWord word={doc.longest} /> : <p className="font-display text-2xl font-bold">{doc.longest.toUpperCase()}</p>}</Section>}
      {doc.deep && <Section title="Deep finds"><p className="font-bold">{doc.deep.join(' · ')}</p></Section>}
      {sending !== null && sendable && dict && partner && (
        <SendSheet
          key={sending} index={sending} sendable={sendable} dict={dict} me={me} partner={partner} onClose={() => setSending(null)}
          onSent={(roundId) => {
            const next = { ...sendable, sent: { ...sendable.sent, [String(sending)]: roundId } };
            setSendable(next);
            void saveSendable(next);
            setSending(null);
          }}
        />
      )}
    </div>
  );
}

function SendSheet({ index, sendable, dict, me, partner, onClose, onSent }: { index: number; sendable: Sendable; dict: Dictionary; me: Member; partner: Member; onClose(): void; onSent(roundId: string): void }) {
  const [roundId] = useState(newId);
  const [busy, setBusy] = useState<Style | null>(null);
  const rack = sendable.racks[index];
  const draft: RoundDoc = { v: 1, kind: 'rack', name: rack.payload.name, style: 'clash', way: 'ghost', createdBy: me.id, createdAt: now(), status: 'open' };
  const { submit } = useSealedRound<FlotsamEntry>(ID, roundId, { notify: revealNotice(roundId, draft) });
  const send = async (style: Style): Promise<void> => {
    setBusy(style);
    try {
      await sendRack({ roundId, round: { ...draft, style, createdAt: now() }, rack, dict, me, partner }, submit);
      sfx.play('whoosh');
      onSent(roundId);
    } catch (err) {
      console.warn('word-flotsam: the rack did not go out', err);
      toast('That did not go out. Try again in a moment.');
      setBusy(null);
    }
  };
  return (
    <Sheet open onClose={onClose} title={`Send to ${partner.name}`} description={`${rack.payload.name} · ${rack.payload.seconds} seconds. Your haul is sealed, and your ghost goes along.`}>
      <div className="flex flex-col gap-3">
        {(['clash', 'echo'] as const).map((style) => (
          <div key={style}>
            <Button block variant={style === 'clash' ? 'primary' : 'secondary'} loading={busy === style} disabled={busy !== null} onClick={() => void send(style)}>{STYLE_LABEL[style]}</Button>
            <p className="mt-1 text-center text-sm text-ink-2 text-balance">{STYLE_BLURB[style]}</p>
          </div>
        ))}
      </div>
    </Sheet>
  );
}
