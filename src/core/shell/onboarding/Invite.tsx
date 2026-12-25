// Sharing a code from a signed-in phone: inviting the partner, or signing in another device of one's own.
import { useCallback, useEffect, useState } from 'react';
import { Copy, RefreshCw, Share2 } from 'lucide-react';
import { Button, OtterAvatar, Screen, Skeleton, toast } from '@/core/ui';
import { celebrate, haptics } from '@/core/fx';
import { now, session, useMe, usePartner, useSpace, type CodeTicket } from '@/core/sdk';
import { go } from '@/core/nav';
import { classifyCodeError, codeLink, formatCode, type CodeKind, type CodeProblem } from '../logic/codes';
import { QrCode } from '../parts/QrCode';
import { copyText, shareLink } from '../parts/share';
import { getLanding, setLanding } from '../boot/landing';
import { useNow } from '../hooks';

function timeLeft(ms: number): string {
  if (ms <= 0) return 'This code has run out.';
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes < 60) return `Works once, for the next ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`;
  const hours = Math.round(minutes / 60);
  return `Works once, for the next ${hours} ${hours === 1 ? 'hour' : 'hours'}.`;
}

// Kept for the life of the page, so leaving and coming back shows the same code instead of burning a new one.
const tickets = new Map<string, CodeTicket>();
// A new code replaces the one before it on the server, so two requests at once would leave a dead code on screen.
const asking = new Map<string, Promise<CodeTicket>>();

function ask(kind: CodeKind, key: string): Promise<CodeTicket> {
  const running = asking.get(key);
  if (running) return running;
  const request = (kind === 'join' ? session.invite() : session.linkDevice()).then((ticket) => {
    tickets.set(key, ticket);
    return ticket;
  });
  asking.set(key, request);
  const done = () => asking.delete(key);
  request.then(done, done);
  return request;
}

function useTicket(kind: CodeKind, owner: string, wanted = true): { ticket: CodeTicket | null; problem: CodeProblem | null; renew: () => void } {
  const key = `${owner}:${kind}`;
  const [ticket, setTicket] = useState<CodeTicket | null>(tickets.get(key) ?? null);
  const [problem, setProblem] = useState<CodeProblem | null>(null);
  const load = useCallback(() => {
    setProblem(null);
    setTicket(null);
    ask(kind, key).then(setTicket, (error: unknown) => setProblem(classifyCodeError(error)));
  }, [kind, key]);
  useEffect(() => {
    if (!wanted) return;
    const held = tickets.get(key);
    if (!held || held.expiresAt - now() < 60_000) load();
  }, [key, load, wanted]);
  return { ticket, problem, renew: load };
}

function CodeCard({ kind, ticket, problem, renew }: { kind: CodeKind; ticket: CodeTicket | null; problem: CodeProblem | null; renew: () => void }) {
  const time = useNow(20_000);
  if (problem) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 rounded-card bg-warn-soft px-5 py-6 text-center">
        <p className="font-extrabold text-ink">{problem === 'offline' ? 'No connection right now' : problem === 'busy' ? 'That was a lot of codes' : 'No code this time'}</p>
        <p className="text-sm text-ink-2">{problem === 'busy' ? 'Wait a few minutes, then make a new one.' : 'Making a code needs the internet for a moment.'}</p>
        <Button variant="secondary" onClick={renew}>Try again</Button>
      </div>
    );
  }
  const expired = ticket !== null && ticket.expiresAt <= time;
  return (
    <div className="flex flex-col items-center gap-3 rounded-[2rem_1.4rem_2.1rem_1.5rem] border border-line bg-surface px-4 py-5 shadow-pop">
      {ticket ? (
        <>
          <div className={expired ? 'opacity-25' : undefined}>
            <QrCode value={codeLink(window.location.origin, kind, ticket.code)} size={196} label={kind === 'join' ? 'QR code of your invite' : 'QR code that signs in your other device'} />
          </div>
          <p data-testid="code" className="nums font-display text-[2.1rem] font-semibold leading-none tracking-[0.06em] text-ink select-all">{formatCode(ticket.code)}</p>
          <p className="text-center text-sm text-ink-2">{timeLeft(ticket.expiresAt - time)}</p>
          {expired && <Button size="sm" icon={<RefreshCw size={16} />} onClick={renew}>Make a new code</Button>}
        </>
      ) : (
        <div className="flex flex-col items-center gap-4" aria-busy="true" aria-label="Making a code">
          <Skeleton width={196} height={196} />
          <Skeleton width={180} height={34} />
        </div>
      )}
    </div>
  );
}

export function InviteScreen() {
  const me = useMe();
  const partner = usePartner();
  const space = useSpace();
  // Straight from launching the Raft: "in I go" instead of a back arrow into onboarding.
  const [fresh] = useState(() => getLanding() === '/invite');
  const { ticket, problem, renew } = useTicket('join', space.id, partner === null);
  useEffect(() => {
    if (fresh && !partner) celebrate('confetti');
    return () => setLanding(null);
  }, [fresh, partner]);

  if (partner) {
    return (
      <Screen title="All aboard" back={fresh ? false : true} footer={<Button size="lg" block onClick={() => go('/', { replace: true })}>Go Home together</Button>}>
        <div className="flex min-h-full flex-col items-center justify-center gap-4 text-center">
          <div className="flex">
            <OtterAvatar look={me.otter} size={132} mood="love" />
            <OtterAvatar look={partner.otter} size={132} mood="love" />
          </div>
          <h2 className="font-display text-2xl font-semibold text-ink">{partner.name} is here</h2>
          <p className="max-w-[19rem] text-ink-2">{space.name} has both of you now, and there is no room for anyone else.</p>
        </div>
      </Screen>
    );
  }

  const url = ticket ? codeLink(window.location.origin, 'join', ticket.code) : '';
  const share = () =>
    shareLink({ title: 'Otter Half', text: `Come aboard ${space.name}. It is a little world for just the two of us.`, url }).then((how) => {
      if (how === 'copied') toast('Invite link copied', { icon: '📋' });
      else if (how === 'failed') toast('Copying did not work here. Send the code instead.', { tone: 'warn' });
    });
  return (
    <Screen
      title={fresh ? `${space.name} is afloat` : 'Invite your partner'}
      subtitle="One spot left, and it is theirs"
      back={fresh ? false : true}
      footer={
        <div className="flex flex-col gap-2.5">
          <Button size="lg" block disabled={!ticket} icon={<Share2 size={20} />} onClick={() => void share()}>Send the invite</Button>
          {fresh && <Button block variant="ghost" onClick={() => go('/', { replace: true })}>Go in and look around</Button>}
        </div>
      }
    >
      <div className="mx-auto flex max-w-[24rem] flex-col gap-4">
        <CodeCard kind="join" ticket={ticket} problem={problem} renew={renew} />
        {ticket && (
          <div className="flex justify-center">
            <Button
              variant="ghost"
              size="sm"
              icon={<Copy size={16} />}
              onClick={() => {
                haptics.light();
                void copyText(url).then((ok) => toast(ok ? 'Invite link copied' : 'Copying did not work here. Send the code instead.', { icon: ok ? '📋' : undefined }));
              }}
            >
              Copy the link
            </Button>
          </div>
        )}
        <p className="text-center text-sm text-ink-2">In the same room? They can scan this with their camera. Otherwise send the link, or read them the code.</p>
      </div>
    </Screen>
  );
}

export function LinkDeviceScreen() {
  const space = useSpace();
  const me = useMe();
  const { ticket, problem, renew } = useTicket('link', `${space.id}.${me.id}`);
  return (
    <Screen title="Link another device" subtitle={`Signs it in as ${me.name}`}>
      <div className="mx-auto flex max-w-[24rem] flex-col gap-4">
        <CodeCard kind="link" ticket={ticket} problem={problem} renew={renew} />
        <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-ink-2 marker:font-extrabold marker:text-ink">
          <li>Scan this with the other device, or open Otter Half there.</li>
          <li>Choose "My Raft is on another device".</li>
          <li>Enter the code.</li>
        </ol>
        <p className="rounded-card bg-surface-2 px-4 py-3 text-sm text-ink-2">Only use this for your own devices: whoever has the code signs in as you. To bring your partner aboard, send them an invite instead.</p>
      </div>
    </Screen>
  );
}
